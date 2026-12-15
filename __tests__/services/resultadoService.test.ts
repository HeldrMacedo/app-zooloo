import { ResultadoService } from '../../services/resultadoService';
import { apiCall } from '../../services/apiClient';

jest.mock('../../services/apiClient', () => ({
  apiCall: jest.fn(),
}));

describe('ResultadoService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sem data vai sem parâmetro: o backend usa o dia dele', async () => {
    const resposta = { data: '2026-12-03', hoje: '2026-12-03', data_minima: '2026-11-03', resultados: [] };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    const r = await ResultadoService.consultar();

    expect(apiCall).toHaveBeenCalledWith({ class: 'ResultadoRestService', method: 'recentes' });
    expect(r).toBe(resposta);
  });

  it('com data envia o dia pedido', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({});
    await ResultadoService.consultar('2026-12-01');
    expect(apiCall).toHaveBeenCalledWith({ class: 'ResultadoRestService', method: 'recentes', data: '2026-12-01' });
  });

  it('com jogo envia o filtro_banca', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({});
    await ResultadoService.consultar('2026-12-01', 4);
    expect(apiCall).toHaveBeenCalledWith({
      class: 'ResultadoRestService',
      method: 'recentes',
      data: '2026-12-01',
      filtro_banca: 4,
    });
  });

  it('propaga o erro do backend', async () => {
    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Consulta limitada aos últimos 30 dias'));
    await expect(ResultadoService.consultar('2026-10-01')).rejects.toThrow('Consulta limitada aos últimos 30 dias');
  });
});
