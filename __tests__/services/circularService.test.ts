import { CircularService } from '@/services/circularService';
import { apiCall } from '@/services/apiClient';

jest.mock('@/services/apiClient', () => ({ apiCall: jest.fn() }));

describe('CircularService', () => {
  it('pendentes devolve a lista de avisos', async () => {
    const circulares = [{ circular_id: 1, titulo: 'A', mensagem: 'B', inicio: '2026-12-27 08:00:00', versao: 'v' }];
    (apiCall as jest.Mock).mockResolvedValueOnce({ circulares });
    expect(await CircularService.pendentes()).toBe(circulares);
    expect(apiCall).toHaveBeenCalledWith({ class: 'CircularRestService', method: 'pendentes' });
  });

  it('marcarLida envia o id e a versão exibida', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ circular_id: 1, lida: true });
    await CircularService.marcarLida({ circular_id: 1, titulo: 'A', mensagem: 'B', inicio: '', versao: 'v' });
    expect(apiCall).toHaveBeenCalledWith({ class: 'CircularRestService', method: 'marcarLida', circular_id: 1, versao: 'v' });
  });
});
