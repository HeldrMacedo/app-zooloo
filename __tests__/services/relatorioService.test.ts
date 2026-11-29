import { RelatorioService } from '../../services/relatorioService';
import { apiCall } from '../../services/apiClient';

jest.mock('../../services/apiClient', () => ({
  apiCall: jest.fn(),
}));

describe('RelatorioService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('resumo envia o período ao CaixaRestService e devolve a resposta sem alterar valores', async () => {
    const resposta = { total_vendido: 100, saldo_liquido: 40 };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    const r = await RelatorioService.resumo({ dataInicio: '2026-11-23', dataFim: '2026-11-29' });

    expect(apiCall).toHaveBeenCalledWith({
      class: 'CaixaRestService',
      method: 'resumo',
      data_inicio: '2026-11-23',
      data_fim: '2026-11-29',
    });
    expect(r).toBe(resposta);
  });

  it('propaga o erro do backend', async () => {
    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Período máximo de 93 dias'));
    await expect(
      RelatorioService.resumo({ dataInicio: '2026-01-01', dataFim: '2026-11-29' }),
    ).rejects.toThrow('Período máximo de 93 dias');
  });

  it('situacaoFechamento consulta o FechamentoDiaRestService', async () => {
    const resposta = { data: '2026-11-29', fechado: false, fechado_em: null, ja_fechado: false };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);
    expect(await RelatorioService.situacaoFechamento()).toBe(resposta);
    expect(apiCall).toHaveBeenCalledWith({ class: 'FechamentoDiaRestService', method: 'situacao' });
  });

  it('fecharDia chama fechar e propaga erro do backend', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ fechado: true });
    await RelatorioService.fecharDia();
    expect(apiCall).toHaveBeenCalledWith({ class: 'FechamentoDiaRestService', method: 'fechar' });

    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Vendedor não encontrado'));
    await expect(RelatorioService.fecharDia()).rejects.toThrow('Vendedor não encontrado');
  });
});
