import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrinterService } from '../../services/PrinterService';
import { imprimirPrimeiraVia, imprimirRecibo, reimprimirRecibo } from '../../services/coletaRecibos';
import type { ReciboColeta } from '../../types/coleta';

jest.mock('../../services/PrinterService', () => ({ PrinterService: { printReceipt: jest.fn() } }));

const printReceipt = PrinterService.printReceipt as jest.Mock;
const recibo: ReciboColeta = {
  lancamento_id: 9,
  vendedor_id: 1,
  vendedor_nome: 'Maria',
  tipo: 'coleta',
  valor: 10,
  observacao: null,
  data_hora: '2026-11-29 10:00:00',
  coletor_id: 1,
  coletor_nome: 'João',
  saldo_atual: 0,
  repetido: false,
};
const texto = (n: number) => (printReceipt.mock.calls[n][0] as string[]).join('\n');

describe('coletaRecibos', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('reimpressão de recibo que já saiu é 2ª via', async () => {
    printReceipt.mockResolvedValue(true);
    await imprimirPrimeiraVia(recibo);
    await reimprimirRecibo(recibo);
    expect(texto(1)).toContain('2ª VIA');
  });

  it('se a via original não saiu, a primeira reimpressão é a original e as seguintes 2ª via', async () => {
    printReceipt.mockResolvedValueOnce(false).mockResolvedValue(true);
    expect(await imprimirPrimeiraVia(recibo)).toBe(false);

    await reimprimirRecibo(recibo);
    expect(texto(1)).not.toContain('2ª VIA');
    await reimprimirRecibo(recibo);
    expect(texto(2)).toContain('2ª VIA');
  });

  it('reimpressão que falha continua pendente como original', async () => {
    printReceipt.mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValue(true);
    await imprimirPrimeiraVia(recibo);
    await reimprimirRecibo(recibo);
    await reimprimirRecibo(recibo);
    expect(texto(2)).not.toContain('2ª VIA');
  });

  it('recibo incompleto ou impressora que lança erro vira false, sem exceção', async () => {
    printReceipt.mockRejectedValue(new Error('bluetooth'));
    expect(await imprimirRecibo(recibo)).toBe(false);
    expect(await imprimirRecibo({ ...recibo, vendedor_nome: undefined } as unknown as ReciboColeta)).toBe(false);
  });
});
