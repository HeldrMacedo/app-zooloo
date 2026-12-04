import type { ItemRepeticao, Modalidade } from '../../types/aposta';
import { avisoIgnorados, montarItensRepeticao } from '../../utils/repeticao';

const milhar: Modalidade = { id: 2, nome: 'Milhar', sigla: 'M', digitos: 4, ativa: true };
const quina: Modalidade = { id: 30, nome: 'Quininha 13', sigla: 'Q13', digitos: 2, ativa: true, qtd_dezenas: 13 };

const item = (extra: Partial<ItemRepeticao> = {}): ItemRepeticao => ({
  modalidade_id: 2,
  filtro_banca: 1,
  palpites: ['1234', '5678'],
  colocacao_inicial: 1,
  colocacao_final: 5,
  valor_palpite: 10,
  rateado: true,
  ...extra,
});

describe('montarItensRepeticao', () => {
  it('monta o item do carrinho com a modalidade da lista e o valor do backend', () => {
    const r = montarItensRepeticao([item()], [milhar]);
    expect(r).toEqual({
      ignorados: 0,
      itens: [
        {
          filtro_banca: 1,
          modalidade: milhar,
          palpites: ['1234', '5678'],
          colocacao_inicial: 1,
          colocacao_final: 5,
          valor_palpite: 10,
          total_item: 20,
          bitT_rateado: true,
        },
      ],
    });
  });

  it('cartela é cobrada uma vez', () => {
    const cartela = item({ modalidade_id: 30, filtro_banca: 2, palpites: ['01', '02', '03'], colocacao_final: 1, valor_palpite: 5 });
    expect(montarItensRepeticao([cartela], [quina]).itens[0].total_item).toBe(5);
  });

  it('modalidade ausente ou inativa no app soma aos ignorados do backend', () => {
    const inativa = { ...milhar, id: 3, ativa: false };
    const r = montarItensRepeticao([item(), item({ modalidade_id: 3 }), item({ modalidade_id: 99 })], [milhar, inativa], 1);
    expect(r.itens).toHaveLength(1);
    expect(r.ignorados).toBe(3);
  });
});

describe('avisoIgnorados', () => {
  it('só avisa quando algo ficou de fora', () => {
    expect(avisoIgnorados(0)).toBeNull();
    expect(avisoIgnorados(1)).toBe('1 aposta não foi repetida: a modalidade não está mais disponível.');
    expect(avisoIgnorados(2)).toBe('2 apostas não foram repetidas: as modalidades não estão mais disponíveis.');
  });
});
