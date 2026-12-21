import { PremioService } from '../../services/premioService';
import { apiCall } from '../../services/apiClient';

jest.mock('../../services/apiClient', () => ({
  apiCall: jest.fn(),
}));

describe('PremioService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('situacao consulta o bilhete', async () => {
    const resposta = { jb_id: 10, itens: [], total_a_pagar: 0, pode_pagar: false, motivo: 'Bilhete não premiado' };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    const r = await PremioService.situacao(10);

    expect(apiCall).toHaveBeenCalledWith({ class: 'PremioRestService', method: 'situacao', bilhete_id: 10 });
    expect(r).toBe(resposta);
  });

  it('pagar envia a chave de idempotência e a versão consultada, em corpo plano', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ total_pago: 50 });
    await PremioService.pagar(10, 'p-abc12345', 'v-100');
    expect(apiCall).toHaveBeenCalledWith({
      class: 'PremioRestService',
      method: 'pagar',
      bilhete_id: 10,
      chave_idempotencia: 'p-abc12345',
      versao_pagamento: 'v-100',
    });
  });

  it('propaga o erro do backend', async () => {
    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Prêmio já pago em 04/12/2026 10:05'));
    await expect(PremioService.pagar(10, 'p-abc12345', 'v-100')).rejects.toThrow('Prêmio já pago em 04/12/2026 10:05');
  });
});
