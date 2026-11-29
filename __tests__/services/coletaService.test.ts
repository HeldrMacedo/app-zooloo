import { apiCall } from '../../services/apiClient';
import { ColetaService } from '../../services/coletaService';

jest.mock('../../services/apiClient', () => ({ apiCall: jest.fn() }));

describe('ColetaService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saldos pede ao ColetaRestService; sem data deixa o backend usar o dia dele', async () => {
    const resposta = { data: '2026-11-29', pontos: [], totais: {} };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    expect(await ColetaService.saldos()).toBe(resposta);
    expect(apiCall).toHaveBeenCalledWith({ class: 'ColetaRestService', method: 'saldos' });
  });

  it('saldos e lancamentos com data enviam o dia pedido', async () => {
    (apiCall as jest.Mock).mockResolvedValue({});
    await ColetaService.saldos('2026-11-28');
    expect(apiCall).toHaveBeenLastCalledWith({ class: 'ColetaRestService', method: 'saldos', data: '2026-11-28' });
    await ColetaService.lancamentos('2026-11-28');
    expect(apiCall).toHaveBeenLastCalledWith({ class: 'ColetaRestService', method: 'lancamentos', data: '2026-11-28' });
  });

  it('lancar envia o lote com as chaves e devolve os recibos', async () => {
    const lote = [
      { chave: 'a1', vendedor_id: 1, tipo: 'coleta' as const, valor: 10.5, observacao: 'x' },
      { chave: 'a2', vendedor_id: 2, tipo: 'pagamento' as const, valor: 3 },
    ];
    const resposta = { lancamentos: [{ lancamento_id: 9 }] };
    (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

    expect(await ColetaService.lancar(lote)).toBe(resposta);
    expect(apiCall).toHaveBeenCalledWith({ class: 'ColetaRestService', method: 'lancar', lancamentos: lote });
  });

  it('excluir envia o id do lançamento', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ excluido: true, lancamento_id: 7 });
    await ColetaService.excluir(7);
    expect(apiCall).toHaveBeenCalledWith({ class: 'ColetaRestService', method: 'excluir', lancamento_id: 7 });
  });

  it('propaga o erro de negócio do backend', async () => {
    (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Acesso restrito ao coletor.'));
    await expect(ColetaService.saldos()).rejects.toThrow('Acesso restrito ao coletor.');
  });
});
