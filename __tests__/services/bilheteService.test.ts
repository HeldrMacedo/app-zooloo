import { BilheteService } from '../../services/bilheteService';
import { apiCall } from '../../services/apiClient';
import { ApostaService } from '../../services/apostaService';

jest.mock('../../services/apiClient', () => ({
  apiCall: jest.fn(),
}));

describe('BilheteService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('itensParaRepetir', () => {
    it('busca os itens do bilhete e completa a modalidade pela lista do jogo', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({
        jb_id: 10,
        itens: [
          { modalidade_id: 2, filtro_banca: 1, palpites: ['1234', '5678'], colocacao_inicial: 1, colocacao_final: 5, valor_palpite: 10, rateado: true },
        ],
        ignorados: 1,
        avisos: ['O valor por palpite mudou.'],
      });
      const milhar = { id: 2, nome: 'Milhar', sigla: 'M', digitos: 4, ativa: true };
      const listar = jest.spyOn(ApostaService, 'listarModalidades').mockResolvedValueOnce([milhar]);

      const r = await BilheteService.itensParaRepetir(10);

      expect(apiCall).toHaveBeenCalledWith({ class: 'BilheteRestService', method: 'repetir', bilhete_id: 10, formato: 2 });
      expect(listar).toHaveBeenCalledWith(1);
      expect(r.ignorados).toBe(1);
      expect(r.avisos).toEqual(['O valor por palpite mudou.']);
      expect(r.itens).toEqual([
        expect.objectContaining({ modalidade: milhar, palpites: ['1234', '5678'], valor_palpite: 10, total_item: 20 }),
      ]);
      listar.mockRestore();
    });
  });

  it('itensParaRepetir: backend anterior sem avisos devolve lista vazia', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({ jb_id: 10, itens: [], ignorados: 0 });
    await expect(BilheteService.itensParaRepetir(10)).resolves.toEqual({ itens: [], ignorados: 0, avisos: [] });
  });

  it('itensParaRepetir: bilhete dividido traz também os itens com o valor de uma extração', async () => {
    (apiCall as jest.Mock).mockResolvedValueOnce({
      jb_id: 10, ignorados: 0, avisos: [], ratear_extracoes: true,
      itens: [{ modalidade_id: 2, filtro_banca: 1, palpites: ['1234'], colocacao_inicial: 1, colocacao_final: 5, valor_palpite: 1, rateado: false, valor_por_extracao: 1.66 }],
    });
    const listar = jest.spyOn(ApostaService, 'listarModalidades').mockResolvedValueOnce([{ id: 2, nome: 'Milhar', sigla: 'M', digitos: 4, ativa: true }]);
    const r = await BilheteService.itensParaRepetir(10);
    expect(r.itens[0]).toMatchObject({ valor_palpite: 1, bitT_rateado: false, total_item: 5 });
    expect(r.semDivisao?.[0]).toMatchObject({ valor_palpite: 1.66, bitT_rateado: true, total_item: 1.66 });
    listar.mockRestore();
  });

  describe('porAutorizacao', () => {
    it('busca pelo código de autorização e devolve o detalhe', async () => {
      const detalhe = { jb_id: 10, string_autorizacao: '261115D0EBBB' };
      (apiCall as jest.Mock).mockResolvedValueOnce(detalhe);

      await expect(BilheteService.porAutorizacao('261115D0EBBB')).resolves.toBe(detalhe);
      expect(apiCall).toHaveBeenCalledWith({
        class: 'BilheteRestService',
        method: 'porAutorizacao',
        autorizacao: '261115D0EBBB',
      });
    });
  });

  describe('lista', () => {
    it('envia filtros e paginação ao backend e devolve a resposta', async () => {
      const resposta = {
        total: 1,
        pagina: 2,
        por_pagina: 20,
        bilhetes: [
          {
            jb_id: 10,
            bilhete_numero: 7,
            data_hora: '2026-11-29 10:00:00',
            total_bilhete: 5,
            comissao_valor: 0.5,
            cancelado: 'N',
            string_autorizacao: 'ABC',
            sorteios_ids: '1,2',
            nome_cliente: null,
          },
        ],
      };
      (apiCall as jest.Mock).mockResolvedValueOnce(resposta);

      const result = await BilheteService.lista({
        dataInicio: '2026-11-29',
        dataFim: '2026-11-29',
        situacao: 'ativos',
        pagina: 2,
      });

      expect(apiCall).toHaveBeenCalledWith({
        class: 'BilheteRestService',
        method: 'lista',
        data_inicio: '2026-11-29',
        data_fim: '2026-11-29',
        situacao: 'ativos',
        pagina: 2,
        por_pagina: 20,
      });
      expect(result).toEqual(resposta);
    });

    it('usa situação "todos", página 1 e 20 por página por padrão', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ total: 0, pagina: 1, por_pagina: 20, bilhetes: [] });

      await BilheteService.lista({ dataInicio: '2026-11-01', dataFim: '2026-11-29' });

      expect(apiCall).toHaveBeenCalledWith(
        expect.objectContaining({ situacao: 'todos', pagina: 1, por_pagina: 20 }),
      );
    });

    it('propaga o erro do backend', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Usuário não autenticado'));
      await expect(
        BilheteService.lista({ dataInicio: '2026-11-29', dataFim: '2026-11-29' }),
      ).rejects.toThrow('Usuário não autenticado');
    });
  });

  describe('detalhe', () => {
    it('consulta sem reimprimir por padrão', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ jb_id: 10 });

      const result = await BilheteService.detalhe(10);

      expect(apiCall).toHaveBeenCalledWith({
        class: 'BilheteRestService',
        method: 'detalhe',
        bilhete_id: 10,
      });
      expect(result).toEqual({ jb_id: 10 });
    });

    it('pede reimprimir=1 para registrar a 2ª via no backend', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({ jb_id: 10, reimpressao: 1 });

      await BilheteService.detalhe(10, { reimprimir: true });

      expect(apiCall).toHaveBeenCalledWith({
        class: 'BilheteRestService',
        method: 'detalhe',
        bilhete_id: 10,
        reimprimir: 1,
      });
    });
  });

  describe('cancelar', () => {
    it('envia o motivo em data.motivo', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce({
        jb_id: 10,
        cancelado: true,
        data_cancelamento: '2026-11-29 10:05:00',
      });

      const result = await BilheteService.cancelar(10, 'Cliente desistiu');

      expect(apiCall).toHaveBeenCalledWith({
        class: 'BilheteRestService',
        method: 'cancelar',
        bilhete_id: 10,
        data: { motivo: 'Cliente desistiu' },
      });
      expect(result.cancelado).toBe(true);
    });

    it('repassa o erro do backend sem tratar como cancelado', async () => {
      (apiCall as jest.Mock).mockRejectedValueOnce(new Error('Tempo limite para cancelamento esgotado'));
      await expect(BilheteService.cancelar(10, 'x')).rejects.toThrow(
        'Tempo limite para cancelamento esgotado',
      );
    });
  });
});
