import {
  calcularTotalAposta,
  extracaoAceitaItens,
  getHojeLocalDate,
  montarJogosPayload,
  parsePalpitesPosicionais,
} from '../../utils/apostaHelpers';
import type { ApostaItem } from '../../types/aposta';

describe('apostaHelpers', () => {
  describe('calcularTotalAposta', () => {
    it('deve calcular corretamente para valor Por Cada (bitT = false)', () => {
      // 1 premio (ex: 1 ao 1)
      expect(calcularTotalAposta(5.00, 1, 1, false)).toBe(5.00);
      // 5 premios (ex: 1 ao 5) -> 5 * 5 = 25
      expect(calcularTotalAposta(5.00, 1, 5, false)).toBe(25.00);
    });

    it('deve calcular corretamente para valor Rateado (bitT = true)', () => {
      // 5 premios, mas rateado -> total = valor da aposta
      expect(calcularTotalAposta(10.00, 1, 5, true)).toBe(10.00);
    });

    it('deve retornar 0 se valor invalido', () => {
      expect(calcularTotalAposta(-5, 1, 5, false)).toBe(0);
      expect(calcularTotalAposta(0, 1, 5, false)).toBe(0);
    });

    it('deve retornar 0 se colocacoes invalidas', () => {
      expect(calcularTotalAposta(10, 5, 1, false)).toBe(0);
    });
  });

  describe('parsePalpitesPosicionais', () => {
    it('deve juntar os palpites com virgula', () => {
      expect(parsePalpitesPosicionais(['1234', '5678'])).toBe('1234,5678');
      expect(parsePalpitesPosicionais(['0000'])).toBe('0000');
    });
  });

  describe('getHojeLocalDate', () => {
    it('deve formatar data local no formato YYYY-MM-DD sem fuso UTC', () => {
      const mockDate = new Date(2026, 6, 29, 21, 30, 0); // 2026-07-29 21:30:00 local
      expect(getHojeLocalDate(mockDate)).toBe('2026-07-29');
    });
  });

  describe('extracaoAceitaItens', () => {
    const item = (colocacao_final: number, filtro_banca?: number) =>
      ({ id_interno: String(colocacao_final), colocacao_inicial: 1, colocacao_final, filtro_banca }) as ApostaItem;

    it('devolve o motivo quando algum item passa da premiacao_maxima', () => {
      expect(extracaoAceitaItens({ premiacao_maxima: 5 }, [item(5)])).toBeNull();
      expect(extracaoAceitaItens({ premiacao_maxima: 5 }, [item(1), item(7)])).toBe('Paga até o 5º prêmio');
      expect(extracaoAceitaItens({ premiacao_maxima: 1 }, [item(2, 1)])).toBe('Paga até o 1º prêmio');
    });

    it('ignora cartela de dezenas e instantâneo', () => {
      expect(extracaoAceitaItens({ premiacao_maxima: 1 }, [item(5, 2), item(6, 3), item(5, 4), item(5, 5)])).toBeNull();
    });

    it('backend antigo, sem premiacao_maxima, não restringe', () => {
      expect(extracaoAceitaItens({}, [item(10)])).toBeNull();
    });
  });

  describe('montarJogosPayload', () => {
    const item = (rateado: boolean): ApostaItem => ({
      id_interno: '1',
      modalidade: { id: 33, nome: 'MILHAR', sigla: 'M', digitos: 4 },
      palpites: ['1421', '8763'],
      colocacao_inicial: 1,
      colocacao_final: 5,
      valor_palpite: 1,
      total_item: rateado ? 2 : 10,
      bitT_rateado: rateado,
    });

    it('envia rateado para o backend calcular total e valor por colocação', () => {
      expect(montarJogosPayload([item(false)], [9], false)).toEqual([
        {
          sorteio_id: 9,
          modalidade_id: 33,
          palpites: ['1421', '8763'],
          colocacao_inicial: 1,
          colocacao_final: 5,
          valor_palpite: 1,
          rateado: false,
        },
      ]);
    });

    it('rateio entre extrações: manda o valor digitado e as extrações, quem divide é o servidor', () => {
      expect(montarJogosPayload([item(true), item(false)], [9, 10], true)).toEqual(
        [true, false].map((rateado) => ({
          ratear_sorteios: [9, 10],
          modalidade_id: 33,
          palpites: ['1421', '8763'],
          colocacao_inicial: 1,
          colocacao_final: 5,
          valor_palpite: 1,
          rateado,
        })),
      );
    });

    it('sem ratear, cada extração leva o valor inteiro', () => {
      const jogos = montarJogosPayload([item(true)], [9, 10], false);
      expect(jogos.map((j) => [j.sorteio_id, j.valor_palpite])).toEqual([[9, 1], [10, 1]]);
    });

    it('ratear com uma extração só é uma venda comum', () => {
      expect(montarJogosPayload([item(true)], [9], true)[0]).toMatchObject({ sorteio_id: 9, valor_palpite: 1 });
    });
  });
});
