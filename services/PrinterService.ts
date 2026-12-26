import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';
import { COLUNAS_CUPOM, COLUNAS_MAX, COLUNAS_MIN } from '@/utils/comprovante';
import ZoolooPrinterModule, { BluetoothDevice } from '../modules/zooloo-printer';

const PREFERRED_PRINTER_KEY = '@zooloo/printer.preferred';
const BACKEND_KEY = '@zooloo/printer.backend';
const COLUNAS_KEY = '@zooloo/printer.colunas';

export type PreferredPrinter = {
  name: string;
  macAddress: string;
};

export type PrinterBackend = 'bluetooth' | 'internal';

/** Escolha em Ajustes. `auto`: impressora interna quando o aparelho tem, senão Bluetooth. */
export type PreferenciaImpressora = 'auto' | PrinterBackend;

/** Largura da Bluetooth até o vendedor escolher outra: bobina de 58 mm. */
const COLUNAS_PADRAO = 32;

export type PrintReceiptOptions = {
  /** Sobrepõe a escolha salva em Ajustes. */
  backend?: PreferenciaImpressora;
  /** Matriz do QR Code (`matrizQr` em utils/qrCode.ts), impressa depois das linhas. */
  qr?: string[] | null;
};

export type ResultadoImpressao =
  | { ok: true }
  | { ok: false; motivo: 'sem-impressora' | 'sem-papel' | 'erro'; mensagem: string };

export const MSG_SEM_IMPRESSORA = 'Nenhuma impressora disponível. Configure uma em Ajustes.';
export const MSG_FALHA_IMPRESSAO = 'Falha ao imprimir. Verifique a impressora e tente novamente.';

/** Códigos que o módulo nativo lança em `printInternal` (CloudPosPrinter.kt). */
const MOTIVO_POR_CODIGO: Record<string, 'sem-impressora' | 'sem-papel'> = {
  ERR_IMPRESSORA_INDISPONIVEL: 'sem-impressora',
  ERR_IMPRESSORA_SEM_PAPEL: 'sem-papel',
};

export class PrinterService {
  /**
   * Backends disponíveis neste aparelho. `internal` só na maquineta CloudPOS
   * (ver docs/design-docs/2026-08-04-cloudpos-printer.md).
   */
  static async getAvailableBackends(): Promise<PrinterBackend[]> {
    const backends: PrinterBackend[] = ['bluetooth'];
    if (await PrinterService.isInternalPrinterAvailable()) {
      backends.push('internal');
    }
    return backends;
  }

  /** Impressora interna da maquineta (CloudPOS). Nunca lança. */
  static async isInternalPrinterAvailable(): Promise<boolean> {
    try {
      return await ZoolooPrinterModule.isInternalPrinterAvailable();
    } catch {
      return false;
    }
  }

  static async getPreferenciaImpressora(): Promise<PreferenciaImpressora> {
    try {
      const salva = await AsyncStorage.getItem(BACKEND_KEY);
      return salva === 'bluetooth' || salva === 'internal' ? salva : 'auto';
    } catch {
      return 'auto';
    }
  }

  static async setPreferenciaImpressora(preferencia: PreferenciaImpressora): Promise<void> {
    await AsyncStorage.setItem(BACKEND_KEY, preferencia);
  }

  static async getColunasBluetooth(): Promise<number> {
    try {
      const colunas = Number(await AsyncStorage.getItem(COLUNAS_KEY));
      return Number.isInteger(colunas) && colunas >= COLUNAS_MIN && colunas <= COLUNAS_MAX ? colunas : COLUNAS_PADRAO;
    } catch {
      return COLUNAS_PADRAO;
    }
  }

  static async setColunasBluetooth(colunas: number): Promise<void> {
    await AsyncStorage.setItem(COLUNAS_KEY, String(colunas));
  }

  /** Largura do cupom na impressora que vai imprimir (ou na do `backend` informado). Nunca lança. */
  static async colunasDoBackend(backend?: PrinterBackend): Promise<number> {
    return (backend ?? (await PrinterService.resolverBackend())) === 'internal'
      ? COLUNAS_CUPOM
      : PrinterService.getColunasBluetooth();
  }

  /** Onde a impressão vai sair, pela escolha (ou pela de Ajustes) e pelo aparelho. */
  static async resolverBackend(escolha?: PreferenciaImpressora): Promise<PrinterBackend> {
    const preferencia = escolha ?? (await PrinterService.getPreferenciaImpressora());
    if (preferencia !== 'auto') return preferencia;
    return (await PrinterService.isInternalPrinterAvailable()) ? 'internal' : 'bluetooth';
  }

  /**
   * Solicita permissões Bluetooth em runtime (Android 12+).
   */
  static async ensureBluetoothPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true;
    }

    const apiLevel =
      typeof Platform.Version === 'number'
        ? Platform.Version
        : parseInt(String(Platform.Version), 10);

    if (!Number.isNaN(apiLevel) && apiLevel < 31) {
      return true;
    }

    try {
      const result = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      ]);

      return (
        result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
        PermissionsAndroid.RESULTS.GRANTED
      );
    } catch (error) {
      console.error('Erro ao solicitar permissões Bluetooth:', error);
      return false;
    }
  }

  /**
   * Obtém a lista de dispositivos Bluetooth pareados
   */
  static async getPairedDevices(): Promise<BluetoothDevice[]> {
    try {
      if (!(await PrinterService.ensureBluetoothPermissions())) {
        return [];
      }
      return await ZoolooPrinterModule.getPairedDevices();
    } catch (error) {
      console.error('Erro ao buscar dispositivos pareados:', error);
      return [];
    }
  }

  /**
   * Conecta a uma impressora Bluetooth através do MAC Address.
   * Se `name` for informado e a conexão tiver sucesso, salva como preferida.
   */
  static async connect(macAddress: string, name?: string): Promise<boolean> {
    try {
      if (!(await PrinterService.ensureBluetoothPermissions())) {
        return false;
      }
      const success = await ZoolooPrinterModule.connect(macAddress);
      if (success && name) {
        await PrinterService.savePreferredPrinter({ name, macAddress });
      } else if (success) {
        const preferred = await PrinterService.getPreferredPrinter();
        if (!preferred || preferred.macAddress !== macAddress) {
          await PrinterService.savePreferredPrinter({
            name: preferred?.name || macAddress,
            macAddress,
          });
        }
      }
      return success;
    } catch (error) {
      console.error('Erro ao conectar com a impressora:', error);
      await PrinterService.disconnect();
      return false;
    }
  }

  /**
   * Desconecta da impressora atual
   */
  static async disconnect(): Promise<boolean> {
    try {
      return await ZoolooPrinterModule.disconnect();
    } catch (error) {
      console.error('Erro ao desconectar:', error);
      return false;
    }
  }

  /**
   * Indica se o socket nativo ainda está aberto.
   */
  static async isConnected(): Promise<boolean> {
    try {
      if (typeof ZoolooPrinterModule.isConnected === 'function') {
        return await ZoolooPrinterModule.isConnected();
      }
      return false;
    } catch (error) {
      console.error('Erro ao verificar conexão da impressora:', error);
      return false;
    }
  }

  /**
   * Reconecta à impressora preferida se necessário.
   */
  static async ensureConnected(): Promise<boolean> {
    if (!(await PrinterService.ensureBluetoothPermissions())) {
      return false;
    }

    if (await PrinterService.isConnected()) {
      return true;
    }

    const preferred = await PrinterService.getPreferredPrinter();
    if (!preferred) {
      return false;
    }

    return PrinterService.connect(preferred.macAddress, preferred.name);
  }

  static async savePreferredPrinter(device: PreferredPrinter): Promise<void> {
    await AsyncStorage.setItem(PREFERRED_PRINTER_KEY, JSON.stringify(device));
  }

  static async getPreferredPrinter(): Promise<PreferredPrinter | null> {
    try {
      const raw = await AsyncStorage.getItem(PREFERRED_PRINTER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PreferredPrinter;
      if (!parsed?.macAddress) return null;
      return {
        name: parsed.name || parsed.macAddress,
        macAddress: parsed.macAddress,
      };
    } catch (error) {
      console.error('Erro ao ler impressora preferida:', error);
      return null;
    }
  }

  static async clearPreferredPrinter(): Promise<void> {
    await AsyncStorage.removeItem(PREFERRED_PRINTER_KEY);
  }

  /**
   * Envia texto para a impressora
   */
  static async printText(text: string): Promise<boolean> {
    try {
      return await ZoolooPrinterModule.printText(text);
    } catch (error) {
      console.error('Erro ao imprimir texto:', error);
      return false;
    }
  }

  /**
   * Imprime um cupom e diz por que falhou (sem impressora, sem papel, erro). Nunca lança.
   * A interna não cai para o Bluetooth: sem papel na maquineta, o pule não pode sair em outra.
   */
  static async imprimir(lines: string[], options?: PrintReceiptOptions): Promise<ResultadoImpressao> {
    try {
      const backend = await PrinterService.resolverBackend(options?.backend);
      if (backend === 'internal') {
        return await PrinterService.imprimirInterna(lines, options?.qr ?? null);
      }
      if (!(await PrinterService.ensureConnected())) {
        return { ok: false, motivo: 'sem-impressora', mensagem: MSG_SEM_IMPRESSORA };
      }
      if (await PrinterService.printBluetoothReceipt(lines, options?.qr ?? null)) return { ok: true };
      // O Android segue dizendo "conectado" depois de a impressora cair: fecha para a próxima reconectar.
      await PrinterService.disconnect();
      return { ok: false, motivo: 'erro', mensagem: MSG_FALHA_IMPRESSAO };
    } catch (error) {
      console.error('Erro ao imprimir cupom:', error);
      return { ok: false, motivo: 'erro', mensagem: MSG_FALHA_IMPRESSAO };
    }
  }

  /** Como `imprimir`, só com sucesso/falha. */
  static async printReceipt(lines: string[], options?: PrintReceiptOptions): Promise<boolean> {
    return (await PrinterService.imprimir(lines, options)).ok;
  }

  private static async imprimirInterna(lines: string[], qr: string[] | null): Promise<ResultadoImpressao> {
    try {
      await ZoolooPrinterModule.printInternal(lines, qr);
      return { ok: true };
    } catch (error) {
      const { code, message } = (error ?? {}) as { code?: string; message?: string };
      return {
        ok: false,
        motivo: (code && MOTIVO_POR_CODIGO[code]) || 'erro',
        mensagem: message || MSG_FALHA_IMPRESSAO,
      };
    }
  }

  /**
   * Caminho Bluetooth ESC/POS (printLines nativo ou loop legado).
   */
  private static async printBluetoothReceipt(lines: string[], qr: string[] | null): Promise<boolean> {
    if (typeof ZoolooPrinterModule.printLines === 'function') {
      return await ZoolooPrinterModule.printLines(lines, qr);
    }

    // Fallback legado (um write por linha, sem QR)
    if (!(await ZoolooPrinterModule.printCommand([0x1b, 0x40]))) {
      return false;
    }

    for (const line of lines) {
      if (!(await ZoolooPrinterModule.printText(line + '\n'))) {
        return false;
      }
    }

    if (!(await ZoolooPrinterModule.printText('\n\n\n'))) {
      return false;
    }

    return true;
  }
}
