import type { ItemRepeticao, Modalidade } from '../../types/aposta';
import { avisoIgnorados, avisosDaRepeticao, montarItensRepeticao, repeticaoParaCarrinho } from '../../utils/repeticao';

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
      avisos: [],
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

describe('montarItensRepeticao — cotação 0', () => {
  const cotado = (cotacao: number) => [{ palpite: '1234', cotacao, componente: 'M' }];

  it('aposta com número a 0% não volta ao carrinho; cotação reduzida volta', () => {
    expect(montarItensRepeticao([item()], [{ ...milhar, palpites_cotados: cotado(0) }])).toEqual({
      itens: [],
      ignorados: 1,
      avisos: [],
    });
    expect(montarItensRepeticao([item()], [{ ...milhar, palpites_cotados: cotado(50) }]).itens).toHaveLength(1);
  });

  it('cartela de dezenas não usa cotação por palpite', () => {
    const cartela = item({ modalidade_id: 30, filtro_banca: 2, palpites: ['01', '02'] });
    const comCotado = { ...quina, palpites_cotados: [{ palpite: '01', cotacao: 0, componente: 'Q13' }] };
    expect(montarItensRepeticao([cartela], [comCotado]).itens).toHaveLength(1);
  });
});

describe('avisoIgnorados', () => {
  it('só avisa quando algo ficou de fora', () => {
    expect(avisoIgnorados(0)).toBeNull();
    expect(avisoIgnorados(1)).toBe('1 aposta não foi repetida: a modalidade ou o número não está mais disponível.');
    expect(avisoIgnorados(2)).toBe('2 apostas não foram repetidas: a modalidade ou o número não está mais disponível.');
  });
});

describe('montarItensRepeticao — fidelidade (CR-09/10)', () => {
  it('ocorrências legítimas iguais voltam repetidas', () => {
    expect(montarItensRepeticao([item(), item()], [milhar]).itens).toHaveLength(2);
  });

  it('não arredonda o valor com fração de centavo (R$ 10 em 3 palpites)', () => {
    const [m] = montarItensRepeticao([item({ palpites: ['1111', '2222', '3333'], valor_palpite: 3.3333333333 })], [milhar]).itens;
    expect(m.valor_palpite).toBe(3.3333333333);
    expect(m.total_item.toFixed(2)).toBe('10.00');
  });

  it('repassa os avisos do backend', () => {
    expect(montarItensRepeticao([item()], [milhar], 0, ['aviso A']).avisos).toEqual(['aviso A']);
  });
});

describe('avisosDaRepeticao', () => {
  it('junta o que ficou de fora com os avisos de histórico', () => {
    expect(avisosDaRepeticao({ itens: [], ignorados: 0, avisos: [] })).toEqual([]);
    expect(avisosDaRepeticao({ itens: [], ignorados: 1, avisos: ['aviso A'] })).toEqual([avisoIgnorados(1), 'aviso A']);
  });
});

describe('montarItensRepeticao — por cada (formato 2)', () => {
  const total = (extra: Partial<ItemRepeticao>, modalidade = milhar) =>
    montarItensRepeticao([item({ modalidade_id: modalidade.id, ...extra })], [modalidade]).itens[0];

  it('estima valor × colocações × palpites; por todos não multiplica a colocação', () => {
    expect(total({ valor_palpite: 2, rateado: false })).toMatchObject({ total_item: 20, bitT_rateado: false });
    expect(total({ valor_palpite: 2, rateado: true })).toMatchObject({ total_item: 4, bitT_rateado: true });
    expect(total({ valor_palpite: 2, rateado: false, colocacao_final: 1 }).total_item).toBe(4);
  });

  it('duque e terno: o intervalo é a janela do jogo e não multiplica', () => {
    const terno: Modalidade = { ...milhar, id: 9, sigla: 'TG', qtd_colocacao_premio: 3 };
    expect(total({ valor_palpite: 2, rateado: false, palpites: ['01x02x03'] }, terno).total_item).toBe(2);
  });

  it('cartela é cobrada uma vez', () => {
    expect(total({ valor_palpite: 5, filtro_banca: 2, rateado: true, colocacao_final: 3 }, quina).total_item).toBe(5);
  });

  it('itens iguais e independentes não se fundem', () => {
    const igual = item({ rateado: false });
    expect(montarItensRepeticao([igual, igual], [milhar]).itens).toHaveLength(2);
  });
});

describe('repeticaoParaCarrinho', () => {
  const dividido = montarItensRepeticao(
    [item({ valor_palpite: 10, valor_por_extracao: 3.33, palpites: ['1234'] })], [milhar], 0, ['Aviso do servidor'], true, ['Limite sem divisão'],
  );

  it('carrinho vazio: valor digitado e chave ligada', () => {
    const r = repeticaoParaCarrinho(dividido, true);
    expect([r.itens[0].valor_palpite, r.ratear]).toEqual([10, true]);
    expect(r.avisos).toEqual([expect.stringContaining('"Ratear" volta ligada'), 'Aviso do servidor']);
  });

  it('carrinho com apostas: valor de uma extração, chave como está', () => {
    const r = repeticaoParaCarrinho(dividido, false);
    expect([r.itens[0].valor_palpite, r.itens[0].bitT_rateado, r.ratear]).toEqual([3.33, true, false]);
    expect(r.avisos).toEqual([expect.stringContaining('valor de uma extração'), 'Aviso do servidor', 'Limite sem divisão']);
  });

  it('bilhete sem divisão ou backend anterior: igual com o carrinho vazio ou não, sem aviso novo', () => {
    const comum = montarItensRepeticao([item()], [milhar]);
    for (const vazio of [true, false]) {
      expect(repeticaoParaCarrinho(comum, vazio)).toEqual({ itens: comum.itens, ratear: false, avisos: [] });
    }
  });

  it('nenhuma aposta disponível: só o motivo, sem falar da divisão', () => {
    const nada = montarItensRepeticao([item({ valor_por_extracao: 3.33 })], [], 0, [], true);
    expect(repeticaoParaCarrinho(nada, true)).toMatchObject({ itens: [], ratear: false, avisos: [expect.stringContaining('não foi repetida')] });
  });
});
