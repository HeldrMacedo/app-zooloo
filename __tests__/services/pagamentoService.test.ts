// @ts-nocheck
import { apiCall } from '@/services/apiClient';
import { PagamentoService } from '@/services/pagamentoService';

jest.mock('@/services/apiClient', () => ({ apiCall: jest.fn() }));

const venda = { chave: 'v-00000001', dono: { vendedor_id: 3 } };
beforeEach(() => jest.clearAllMocks());

it('lista os meios liberados', async () => {
  const meios = [{ codigo: 'PIX', descricao: 'Pix', valor_minimo: 1 }];
  apiCall.mockResolvedValue({ meios });
  expect(await PagamentoService.listarMeios()).toEqual(meios);
  expect(apiCall).toHaveBeenCalledWith({ class: 'PagamentoRestService', method: 'meios' });
});

it('consulta a cobrança da pendência, com o vendedor dela', async () => {
  apiCall.mockResolvedValue({ situacao: 'aguardando' });
  expect(await PagamentoService.consultarPix(venda)).toEqual({ situacao: 'aguardando' });
  expect(apiCall).toHaveBeenLastCalledWith({
    class: 'PagamentoRestService', method: 'status', chave_idempotencia: 'v-00000001', vendedor_esperado: 3,
  });
});
