import { RelatorioService } from '../../services/relatorioService';
import { apiCall } from '../../services/apiClient';

jest.mock('../../services/apiClient', () => ({
  apiCall: jest.fn(),
}));

describe('RelatorioService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('"hoje" vai sem datas: o backend usa o dia dele', async () => {
    const resposta = { total_vendido: 100, saldo_liquido: 40 };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    const r = await RelatorioService.resumo('hoje');

    expect(apiCall).toHaveBeenCalledWith({ class: 'CaixaRestService', method: 'resumo' });
    expect(r).toBe(resposta);
  });

  it('"7 dias" e "30 dias" vão como `dias`, sem depender do relógio do aparelho', async () => {
    (apiCall as jest.Mock).mockResolvedValue({});
    await RelatorioService.resumo('7dias');
    expect(apiCall).toHaveBeenLastCalledWith({ class: 'CaixaRestService', method: 'resumo', dias: 7 });
    await RelatorioService.resumo('30dias');
    expect(apiCall).toHaveBeenLastCalledWith({ class: 'CaixaRestService', method: 'resumo', dias: 30 });
  });

  it('faixa livre vai como data_inicio/data_fim', async () => {
    (apiCall as jest.Mock).mockResolvedValue({});
    await RelatorioService.resumo({ data_inicio: '2026-12-03', data_fim: '2026-12-10' });
    expect(apiCall).toHaveBeenLastCalledWith({
      class: 'CaixaRestService',
      method: 'resumo',
      data_inicio: '2026-12-03',
      data_fim: '2026-12-10',
    });
  });

  it('propaga o erro do backend', async () => {
    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Período máximo de 93 dias'));
    await expect(RelatorioService.resumo('30dias')).rejects.toThrow('Período máximo de 93 dias');
  });

  it('situacaoFechamento consulta o FechamentoDiaRestService', async () => {
    const resposta = { data: '2026-11-29', fechado: false, fechado_em: null, ja_fechado: false };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);
    expect(await RelatorioService.situacaoFechamento()).toBe(resposta);
    expect(apiCall).toHaveBeenCalledWith({ class: 'FechamentoDiaRestService', method: 'situacao' });
  });

  it('fecharDia envia o dia confirmado na tela e propaga erro do backend', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ fechado: true });
    await RelatorioService.fecharDia('2026-11-29');
    expect(apiCall).toHaveBeenCalledWith({
      class: 'FechamentoDiaRestService',
      method: 'fechar',
      data: '2026-11-29',
    });

    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('O dia mudou desde que a tela foi aberta.'));
    await expect(RelatorioService.fecharDia('2026-11-28')).rejects.toThrow('O dia mudou');
  });
});
