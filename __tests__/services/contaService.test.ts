import { ContaService } from '../../services/contaService';
import { apiCall } from '../../services/apiClient';

jest.mock('../../services/apiClient', () => ({ apiCall: jest.fn() }));

describe('ContaService', () => {
  it('perfil chama VendedorRestService::me e devolve a resposta', async () => {
    const resposta = { vendedor_id: 7, nome: 'Maria' };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);
    expect(await ContaService.perfil()).toBe(resposta);
    expect(apiCall).toHaveBeenCalledWith({ class: 'VendedorRestService', method: 'me' });
  });
});
