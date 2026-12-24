import { errosPorItem } from '../../utils/validacaoBilhete';

const item = (id: string) =>
  ({
    id_interno: id,
    modalidade: { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4 },
    palpites: ['1234'],
    colocacao_inicial: 1,
    colocacao_final: 1,
    valor_palpite: 1,
    bitT_rateado: true,
    total_item: 1,
  }) as any;

const erro = (indice: number, mensagem: string) => ({ indice, sorteio_id: 0, modalidade_id: 2, mensagem });

describe('errosPorItem', () => {
  const itens = [item('a'), item('b')];

  it('liga o índice do payload ao item (extração × item)', () => {
    expect(errosPorItem([erro(1, 'x')], itens, [{ sorteio_id: 11, descricao: 'PT' }])).toEqual({ b: ['x'] });
  });

  it('com várias extrações diz de qual é o erro', () => {
    const extracoes = [
      { sorteio_id: 11, descricao: 'PT' },
      { sorteio_id: 12, descricao: 'CM' },
    ];
    expect(errosPorItem([erro(0, 'x'), erro(2, 'x'), erro(3, 'y')], itens, extracoes)).toEqual({
      a: ['PT: x', 'CM: x'],
      b: ['CM: y'],
    });
  });

  it('no rateio há um jogo por item: a extração vem do sorteio_id do erro', () => {
    const extracoes = [
      { sorteio_id: 11, descricao: 'PT' },
      { sorteio_id: 12, descricao: 'CM' },
    ];
    expect(errosPorItem([{ ...erro(1, 'x'), sorteio_id: 12 }], itens, extracoes)).toEqual({ b: ['CM: x'] });
  });

  it('não repete a mesma mensagem no item', () => {
    expect(errosPorItem([erro(0, 'x'), erro(0, 'x')], itens, [{ sorteio_id: 11, descricao: 'PT' }])).toEqual({
      a: ['x'],
    });
  });

  it('carrinho vazio não quebra', () => {
    expect(errosPorItem([erro(0, 'x')], [], [])).toEqual({});
  });
});
