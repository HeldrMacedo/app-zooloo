import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import { MSG_FALHA_IMPRESSAO, MSG_SEM_IMPRESSORA, PrinterService } from '../../services/PrinterService';
import ZoolooPrinterModule from '../../modules/zooloo-printer';

jest.mock('../../modules/zooloo-printer', () => ({
  getPairedDevices: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  isConnected: jest.fn(),
  printText: jest.fn(),
  printCommand: jest.fn(),
  printLines: jest.fn(),
  isInternalPrinterAvailable: jest.fn(),
  printInternal: jest.fn(),
}));

describe('PrinterService', () => {
  const originalPlatform = { ...Platform };

  afterEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatform.OS,
    });
    Object.defineProperty(Platform, 'Version', {
      configurable: true,
      value: originalPlatform.Version,
    });
  });

  beforeEach(async () => {
    await AsyncStorage.clear();
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'android',
    });
    Object.defineProperty(Platform, 'Version', {
      configurable: true,
      value: 33,
    });
    jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue({
      [PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]: PermissionsAndroid.RESULTS.GRANTED,
      [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN]: PermissionsAndroid.RESULTS.GRANTED,
    } as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>);

    // Reattach printLines if a previous test deleted it for the legacy fallback path
    if (typeof (ZoolooPrinterModule as { printLines?: unknown }).printLines !== 'function') {
      (ZoolooPrinterModule as unknown as { printLines: jest.Mock }).printLines = jest.fn();
    }
    (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(false);
    (ZoolooPrinterModule.printInternal as jest.Mock).mockResolvedValue(true);
    // Caminho Bluetooth: impressora já conectada, salvo quando o teste diz o contrário.
    (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(true);
  });

  it('deve retornar a lista de dispositivos pareados', async () => {
    const mockDevices = [{ name: 'MOCK_PRINTER', macAddress: '00:11:22:33:44:55' }];
    (ZoolooPrinterModule.getPairedDevices as jest.Mock).mockResolvedValue(mockDevices);

    const devices = await PrinterService.getPairedDevices();
    expect(devices).toEqual(mockDevices);
    expect(ZoolooPrinterModule.getPairedDevices).toHaveBeenCalledTimes(1);
  });

  it('deve lidar com erro ao buscar dispositivos e retornar array vazio', async () => {
    (ZoolooPrinterModule.getPairedDevices as jest.Mock).mockRejectedValue(
      new Error('Bluetooth Error'),
    );

    const devices = await PrinterService.getPairedDevices();
    expect(devices).toEqual([]);
  });

  it('retorna false se permissão Bluetooth for negada', async () => {
    (PermissionsAndroid.requestMultiple as jest.Mock).mockResolvedValue({
      [PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]: PermissionsAndroid.RESULTS.DENIED,
      [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN]: PermissionsAndroid.RESULTS.DENIED,
    });

    await expect(PrinterService.ensureBluetoothPermissions()).resolves.toBe(false);
  });

  it('não lista dispositivos se permissão for negada', async () => {
    (PermissionsAndroid.requestMultiple as jest.Mock).mockResolvedValue({
      [PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]: PermissionsAndroid.RESULTS.DENIED,
    });

    const devices = await PrinterService.getPairedDevices();
    expect(devices).toEqual([]);
    expect(ZoolooPrinterModule.getPairedDevices).not.toHaveBeenCalled();
  });

  it('deve conectar a uma impressora corretamente', async () => {
    (ZoolooPrinterModule.connect as jest.Mock).mockResolvedValue(true);

    const success = await PrinterService.connect('00:11:22:33:44:55', 'MTP-II');
    expect(success).toBe(true);
    expect(ZoolooPrinterModule.connect).toHaveBeenCalledWith('00:11:22:33:44:55');
    await expect(PrinterService.getPreferredPrinter()).resolves.toEqual({
      name: 'MTP-II',
      macAddress: '00:11:22:33:44:55',
    });
  });

  it('sem conseguir salvar a preferida, fecha o socket: não imprime numa impressora que Ajustes não mostra', async () => {
    (ZoolooPrinterModule.connect as jest.Mock).mockResolvedValue(true);
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disco cheio'));
    expect(await PrinterService.connect('CC:DD', 'B')).toBe(false);
    expect(ZoolooPrinterModule.disconnect).toHaveBeenCalledTimes(1);
  });

  it('salva e recupera impressora preferida', async () => {
    await PrinterService.savePreferredPrinter({
      name: 'MTP-II',
      macAddress: '00:11:22:33:44:55',
    });
    await expect(PrinterService.getPreferredPrinter()).resolves.toEqual({
      name: 'MTP-II',
      macAddress: '00:11:22:33:44:55',
    });
  });

  it('ensureConnected reconecta à preferida quando desconectado', async () => {
    await PrinterService.savePreferredPrinter({
      name: 'MTP-II',
      macAddress: '00:11:22:33:44:55',
    });
    (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(false);
    (ZoolooPrinterModule.connect as jest.Mock).mockResolvedValue(true);

    const ok = await PrinterService.ensureConnected();
    expect(ok).toBe(true);
    expect(ZoolooPrinterModule.connect).toHaveBeenCalledWith('00:11:22:33:44:55');
  });

  it('ensureConnected retorna true se já estiver conectado', async () => {
    (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(true);

    const ok = await PrinterService.ensureConnected();
    expect(ok).toBe(true);
    expect(ZoolooPrinterModule.connect).not.toHaveBeenCalled();
  });

  it('deve formatar e imprimir um cupom básico via printLines', async () => {
    (ZoolooPrinterModule.printLines as jest.Mock).mockResolvedValue(true);

    const lines = ['Zooloo Bet', 'Bilhete: 12345'];
    const success = await PrinterService.printReceipt(lines);

    expect(success).toBe(true);
    expect(ZoolooPrinterModule.printLines).toHaveBeenCalledWith(lines, null);
  });

  it('falha na escrita fecha o socket, para a próxima impressão reconectar, sem reenviar o cupom', async () => {
    (ZoolooPrinterModule.printLines as jest.Mock).mockResolvedValue(false);
    expect(await PrinterService.imprimir(['A'])).toEqual({ ok: false, motivo: 'erro', mensagem: MSG_FALHA_IMPRESSAO });
    expect(ZoolooPrinterModule.disconnect).toHaveBeenCalledTimes(1);
    expect(ZoolooPrinterModule.printLines).toHaveBeenCalledTimes(1);
  });

  it('fallback legado: retorna false se printCommand falhar', async () => {
    delete (ZoolooPrinterModule as { printLines?: unknown }).printLines;
    (ZoolooPrinterModule.printCommand as jest.Mock).mockResolvedValue(false);
    (ZoolooPrinterModule.printText as jest.Mock).mockResolvedValue(true);

    const ok = await PrinterService.printReceipt(['Linha']);
    expect(ok).toBe(false);
  });

  it('fallback legado: retorna false se algum printText falhar', async () => {
    delete (ZoolooPrinterModule as { printLines?: unknown }).printLines;
    (ZoolooPrinterModule.printCommand as jest.Mock).mockResolvedValue(true);
    (ZoolooPrinterModule.printText as jest.Mock)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    const ok = await PrinterService.printReceipt(['A', 'B']);
    expect(ok).toBe(false);
  });

  it('fallback legado: imprime cupom com reset e feed', async () => {
    delete (ZoolooPrinterModule as { printLines?: unknown }).printLines;
    (ZoolooPrinterModule.printCommand as jest.Mock).mockResolvedValue(true);
    (ZoolooPrinterModule.printText as jest.Mock).mockResolvedValue(true);

    const lines = ['Zooloo Bet', 'Bilhete: 12345'];
    const success = await PrinterService.printReceipt(lines);

    expect(success).toBe(true);
    expect(ZoolooPrinterModule.printCommand).toHaveBeenCalledWith([0x1b, 0x40]);
    expect(ZoolooPrinterModule.printText).toHaveBeenCalledWith('Zooloo Bet\n');
    expect(ZoolooPrinterModule.printText).toHaveBeenCalledWith('Bilhete: 12345\n');
    expect(ZoolooPrinterModule.printText).toHaveBeenCalledWith('\n\n\n');
  });

  it('backends: sem CloudPOS reporta apenas bluetooth', async () => {
    (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(false);

    await expect(PrinterService.isInternalPrinterAvailable()).resolves.toBe(false);
    await expect(PrinterService.getAvailableBackends()).resolves.toEqual(['bluetooth']);
  });

  it('backends: com CloudPOS reporta bluetooth e internal', async () => {
    (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);

    await expect(PrinterService.getAvailableBackends()).resolves.toEqual([
      'bluetooth',
      'internal',
    ]);
  });

  it('isInternalPrinterAvailable: erro do módulo nativo vira false', async () => {
    (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockRejectedValue(new Error('sem SDK'));
    await expect(PrinterService.isInternalPrinterAvailable()).resolves.toBe(false);
  });

  describe('preferência e escolha do backend', () => {
    it('sem escolha salva é automática', async () => {
      await expect(PrinterService.getPreferenciaImpressora()).resolves.toBe('auto');
    });

    it('salva e lê a escolha; valor desconhecido volta para automática', async () => {
      await PrinterService.setPreferenciaImpressora('bluetooth');
      await expect(PrinterService.getPreferenciaImpressora()).resolves.toBe('bluetooth');
      await AsyncStorage.setItem('@zooloo/printer.backend', 'impressora-x');
      await expect(PrinterService.getPreferenciaImpressora()).resolves.toBe('auto');
    });

    it('automática: interna na maquineta, Bluetooth no celular', async () => {
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      await expect(PrinterService.resolverBackend()).resolves.toBe('internal');
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(false);
      await expect(PrinterService.resolverBackend()).resolves.toBe('bluetooth');
    });

    it('escolha salva em Ajustes vale mesmo na maquineta', async () => {
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      await PrinterService.setPreferenciaImpressora('bluetooth');
      await expect(PrinterService.resolverBackend()).resolves.toBe('bluetooth');
      await expect(PrinterService.resolverBackend('internal')).resolves.toBe('internal');
    });
  });

  describe('colunas por impressora', () => {
    it('Bluetooth começa em 32 e guarda a largura escolhida', async () => {
      await expect(PrinterService.getColunasBluetooth()).resolves.toBe(32);
      await PrinterService.setColunasBluetooth(48);
      await expect(PrinterService.getColunasBluetooth()).resolves.toBe(48);
      await expect(AsyncStorage.getItem('@zooloo/printer.colunas')).resolves.toBe('48');
    });

    it('aceita qualquer largura de 24 a 80', async () => {
      for (const colunas of [24, 42, 80]) {
        await PrinterService.setColunasBluetooth(colunas);
        await expect(PrinterService.colunasDoBackend('bluetooth')).resolves.toBe(colunas);
      }
    });

    it('valor inválido ou falha do storage volta para 32', async () => {
      for (const salvo of ['23', '81', '42.5', 'x', '']) {
        await AsyncStorage.setItem('@zooloo/printer.colunas', salvo);
        await expect(PrinterService.getColunasBluetooth()).resolves.toBe(32);
      }
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('storage'));
      await expect(PrinterService.getColunasBluetooth()).resolves.toBe(32);
    });

    it('interna usa 47; Bluetooth usa a escolhida', async () => {
      await PrinterService.setColunasBluetooth(48);
      await expect(PrinterService.colunasDoBackend('internal')).resolves.toBe(47);
      await expect(PrinterService.colunasDoBackend('bluetooth')).resolves.toBe(48);
    });

    it('sem backend informado segue a impressora que vai imprimir', async () => {
      await expect(PrinterService.colunasDoBackend()).resolves.toBe(32);
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      await expect(PrinterService.colunasDoBackend()).resolves.toBe(47);
    });
  });

  describe('imprimir', () => {
    const erroNativo = (code: string, message: string) => Object.assign(new Error(message), { code });

    it('maquineta: imprime na interna sem tocar no Bluetooth', async () => {
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printInternal as jest.Mock).mockResolvedValue(true);

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({ ok: true });
      expect(ZoolooPrinterModule.printInternal).toHaveBeenCalledWith(['A'], null);
      expect(ZoolooPrinterModule.isConnected).not.toHaveBeenCalled();
      expect(ZoolooPrinterModule.printLines).not.toHaveBeenCalled();
    });

    it('sem papel na interna: motivo sem-papel com a mensagem do nativo, sem cair para Bluetooth', async () => {
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printInternal as jest.Mock).mockRejectedValue(
        erroNativo('ERR_IMPRESSORA_SEM_PAPEL', 'Impressora sem papel ou com a tampa aberta.'),
      );

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({
        ok: false,
        motivo: 'sem-papel',
        mensagem: 'Impressora sem papel ou com a tampa aberta.',
      });
      expect(ZoolooPrinterModule.printLines).not.toHaveBeenCalled();
    });

    it('outros erros do SDK: motivo erro com a mensagem do nativo', async () => {
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printInternal as jest.Mock).mockRejectedValue(
        erroNativo('ERR_IMPRESSORA_OCUPADA', 'Impressora ocupada. Aguarde e tente de novo.'),
      );

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({
        ok: false,
        motivo: 'erro',
        mensagem: 'Impressora ocupada. Aguarde e tente de novo.',
      });
    });

    it('interna escolhida em aparelho sem ela: sem-impressora', async () => {
      (ZoolooPrinterModule.printInternal as jest.Mock).mockRejectedValue(
        erroNativo('ERR_IMPRESSORA_INDISPONIVEL', 'Este aparelho não tem impressora interna.'),
      );

      const r = await PrinterService.imprimir(['A'], { backend: 'internal' });
      expect(r).toEqual({ ok: false, motivo: 'sem-impressora', mensagem: 'Este aparelho não tem impressora interna.' });
    });

    it('erro sem mensagem usa o texto padrão', async () => {
      (ZoolooPrinterModule.printInternal as jest.Mock).mockRejectedValue({});
      const r = await PrinterService.imprimir(['A'], { backend: 'internal' });
      expect(r).toEqual({ ok: false, motivo: 'erro', mensagem: MSG_FALHA_IMPRESSAO });
    });

    it('celular sem impressora Bluetooth conectada: sem-impressora', async () => {
      (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(false);

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({
        ok: false,
        motivo: 'sem-impressora',
        mensagem: MSG_SEM_IMPRESSORA,
      });
      expect(ZoolooPrinterModule.printLines).not.toHaveBeenCalled();
    });

    it('Bluetooth reconecta à preferida e imprime', async () => {
      (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(false);
      (ZoolooPrinterModule.connect as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printLines as jest.Mock).mockResolvedValue(true);
      await PrinterService.savePreferredPrinter({ name: 'BT', macAddress: 'AA:BB' });

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({ ok: true });
      expect(ZoolooPrinterModule.connect).toHaveBeenCalledWith('AA:BB');
    });

    it('Bluetooth conectado mas a impressão falha: erro', async () => {
      (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printLines as jest.Mock).mockResolvedValue(false);

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({
        ok: false,
        motivo: 'erro',
        mensagem: MSG_FALHA_IMPRESSAO,
      });
    });

    it('exceção inesperada não escapa', async () => {
      (ZoolooPrinterModule.isConnected as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printLines as jest.Mock).mockRejectedValue(new Error('socket'));
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

      await expect(PrinterService.imprimir(['A'])).resolves.toEqual({
        ok: false,
        motivo: 'erro',
        mensagem: MSG_FALHA_IMPRESSAO,
      });
      spy.mockRestore();
    });

    it('printReceipt devolve só o ok', async () => {
      (ZoolooPrinterModule.isInternalPrinterAvailable as jest.Mock).mockResolvedValue(true);
      (ZoolooPrinterModule.printInternal as jest.Mock).mockResolvedValue(true);
      await expect(PrinterService.printReceipt(['A'])).resolves.toBe(true);
      (ZoolooPrinterModule.printInternal as jest.Mock).mockRejectedValue(erroNativo('ERR_IMPRESSORA', 'x'));
      await expect(PrinterService.printReceipt(['A'])).resolves.toBe(false);
    });
  });
});
