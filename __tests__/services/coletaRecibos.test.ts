import AsyncStorage from '@react-native-async-storage/async-storage';
import { MSG_FALHA_IMPRESSAO, PrinterService } from '../../services/PrinterService';
import { imprimirPrimeirasVias, imprimirRecibo, registrarPendentes, reimprimirRecibo } from '../../services/coletaRecibos';
import type { ReciboColeta } from '../../types/coleta';

jest.mock('../../services/PrinterService', () => ({
  MSG_FALHA_IMPRESSAO: 'Falha ao imprimir.',
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));

const imprimir = PrinterService.imprimir as jest.Mock;
let recibo: ReciboColeta = {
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
const falha = { ok: false, motivo: 'sem-papel', mensagem: 'Impressora sem papel.' };
/** O que as telas fazem com a resposta do servidor. */
const lancar = async (recibos: ReciboColeta[]) => {
  await registrarPendentes(recibos);
  return imprimirPrimeirasVias(recibos);
};
const texto = (n: number) => (imprimir.mock.calls[n][0] as string[]).join('\n');

describe('coletaRecibos', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    recibo = { ...recibo, lancamento_id: recibo.lancamento_id + 1000 }; // o serviço lembra o que já imprimiu
    await AsyncStorage.clear();
  });

  it('reimpressão de recibo que já saiu é 2ª via', async () => {
    imprimir.mockResolvedValue({ ok: true });
    await lancar([recibo]);
    await reimprimirRecibo(recibo);
    expect(texto(1)).toContain('2ª VIA');
  });

  it('se a via original não saiu, a primeira reimpressão é a original e as seguintes 2ª via', async () => {
    imprimir.mockResolvedValueOnce(falha).mockResolvedValue({ ok: true });
    expect(await lancar([recibo])).toEqual([falha]);

    await reimprimirRecibo(recibo);
    expect(texto(1)).not.toContain('2ª VIA');
    await reimprimirRecibo(recibo);
    expect(texto(2)).toContain('2ª VIA');
  });

  it('reimpressão que falha continua pendente como original', async () => {
    imprimir.mockResolvedValueOnce(falha).mockResolvedValueOnce(falha).mockResolvedValue({ ok: true });
    await lancar([recibo]);
    await reimprimirRecibo(recibo);
    await reimprimirRecibo(recibo);
    expect(texto(2)).not.toContain('2ª VIA');
  });

  it('recibo sai na largura da impressora', async () => {
    imprimir.mockResolvedValue({ ok: true });
    await imprimirRecibo(recibo);
    expect(imprimir.mock.calls[0][0]).toContain('-'.repeat(32));
  });

  it('recibo incompleto ou impressora que lança erro vira falha com mensagem, sem exceção', async () => {
    imprimir.mockRejectedValue(new Error('bluetooth'));
    const erro = { ok: false, motivo: 'erro', mensagem: MSG_FALHA_IMPRESSAO };
    expect(await imprimirRecibo(recibo)).toEqual(erro);
    expect(await imprimirRecibo({ ...recibo, vendedor_nome: undefined } as unknown as ReciboColeta)).toEqual(erro);
  });

  it('diz qual via tentou imprimir e por que falhou', async () => {
    imprimir.mockResolvedValue(falha);
    await lancar([recibo]);
    expect(await reimprimirRecibo(recibo)).toEqual({ resultado: falha, segundaVia: false });
    expect(await reimprimirRecibo({ ...recibo, lancamento_id: 10 })).toEqual({ resultado: falha, segundaVia: true });
  });

  it('app morto durante a impressão do lote: o que não saiu volta como original, o que saiu como 2ª via (A55)', async () => {
    const [a, b, c] = [1, 2, 3].map((lancamento_id) => ({ ...recibo, lancamento_id }));
    let soltar!: (r: unknown) => void;
    imprimir.mockResolvedValueOnce({ ok: true }).mockReturnValueOnce(new Promise((r) => (soltar = r))).mockResolvedValue(falha);
    const interrompido = lancar([a, b, c]);
    await new Promise((r) => setTimeout(r, 0));
    expect(imprimir).toHaveBeenCalledTimes(2);

    // Processo novo: só o AsyncStorage sobrevive.
    let novo!: typeof import('../../services/coletaRecibos');
    let impressora!: jest.Mock;
    jest.isolateModules(() => {
      jest.doMock('@react-native-async-storage/async-storage', () => AsyncStorage);
      novo = require('../../services/coletaRecibos');
      impressora = require('../../services/PrinterService').PrinterService.imprimir;
    });
    impressora.mockResolvedValue({ ok: true });
    expect((await novo.reimprimirRecibo(a)).segundaVia).toBe(true);
    expect((await novo.reimprimirRecibo(b)).segundaVia).toBe(false);
    expect((await novo.reimprimirRecibo(c)).segundaVia).toBe(false);

    soltar(falha); // libera a fila deste módulo para os próximos testes
    await interrompido;
  });

  it('reimprimir com a original ainda na impressora espera e sai como 2ª via', async () => {
    let terminar!: (r: unknown) => void;
    imprimir.mockReturnValueOnce(new Promise((r) => (terminar = r))).mockResolvedValue({ ok: true });
    await registrarPendentes([recibo]);
    const original = imprimirPrimeirasVias([recibo]);
    const segunda = reimprimirRecibo(recibo);
    await new Promise((r) => setTimeout(r, 0));
    expect(imprimir).toHaveBeenCalledTimes(1);
    terminar({ ok: true });
    await original;
    expect((await segunda).segundaVia).toBe(true);
  });

  it('mesmo lançamento respondido duas vezes (reenvio em paralelo) sai uma original e uma 2ª via', async () => {
    imprimir.mockResolvedValue({ ok: true });
    await registrarPendentes([recibo]);
    await registrarPendentes([recibo]);
    await Promise.all([imprimirPrimeirasVias([recibo]), imprimirPrimeirasVias([{ ...recibo, repetido: true }])]);
    expect(texto(0)).not.toContain('2ª VIA');
    expect(texto(1)).toContain('2ª VIA');
    await registrarPendentes([recibo]); // terceira resposta, atrasada: não volta a ser original
    expect((await reimprimirRecibo(recibo)).segundaVia).toBe(true);
  });

  it('lote novo não derruba pendências antigas', async () => {
    imprimir.mockResolvedValue({ ok: true });
    const serie = (n: number, base: number) => Array.from({ length: n }, (_, i) => ({ ...recibo, lancamento_id: base + i }));
    await registrarPendentes(serie(150, 50000));
    await registrarPendentes(serie(100, 60000));
    expect((await reimprimirRecibo({ ...recibo, lancamento_id: 50000 })).segundaVia).toBe(false);
  });

  it('original impressa sem conseguir gravar no aparelho: a reimpressão é 2ª via', async () => {
    imprimir.mockResolvedValue({ ok: true });
    await registrarPendentes([recibo]);
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disco cheio'));
    await imprimirPrimeirasVias([recibo]);
    expect((await reimprimirRecibo(recibo)).segundaVia).toBe(true);
  });
});
