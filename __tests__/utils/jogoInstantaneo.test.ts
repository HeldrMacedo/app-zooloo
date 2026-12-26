import type { ApostaItem, BilheteRegistroResponse } from '@/types/aposta';
import {
  FILTRO_BANCA_INSTANTANEO,
  bilheteInstantaneo,
  ehJogoInstantaneo,
  excedeLimitePalpites,
  falhaResultado,
  mensagemLimitePalpites,
  montarJogosInstantaneos,
  resultadoCompleto,
} from '@/utils/jogoInstantaneo';

const item = (over: Partial<ApostaItem> = {}): ApostaItem => ({
  id_interno: 'a',
  filtro_banca: 5,
  modalidade: { id: 39, nome: 'Dezena Instantânea', sigla: 'DINST', digitos: 2 },
  palpites: ['85', '94'],
  colocacao_inicial: 1,
  colocacao_final: 5,
  valor_palpite: 1,
  total_item: 10,
  bitT_rateado: false,
  ...over,
});

describe('jogoInstantaneo', () => {
  it('filtro_banca 5 é o jogo instantâneo', () => {
    expect(FILTRO_BANCA_INSTANTANEO).toBe(5);
    expect(ehJogoInstantaneo(5)).toBe(true);
    expect(ehJogoInstantaneo(1)).toBe(false);
    expect(ehJogoInstantaneo(2)).toBe(false);
  });

  it('bilhete é instantâneo quando algum sorteio vem com instantanea', () => {
    const base = { sorteios: [] } as unknown as BilheteRegistroResponse;
    expect(bilheteInstantaneo(base)).toBe(false);
    expect(bilheteInstantaneo({ ...base, sorteios: undefined })).toBe(false);
    expect(bilheteInstantaneo({ ...base, sorteios: [{ instantanea: false }] } as never)).toBe(false);
    expect(bilheteInstantaneo({ ...base, sorteios: [{ instantanea: true }] } as never)).toBe(true);
  });

  it('payload do instantâneo vai sem sorteio_id, um jogo por item', () => {
    const jogos = montarJogosInstantaneos([
      item(),
      item({ id_interno: 'b', modalidade: { id: 40, nome: 'Grupo', sigla: 'GINST', digitos: 2 }, palpites: ['15'], colocacao_final: 1, bitT_rateado: true }),
    ]);
    expect(jogos).toEqual([
      { modalidade_id: 39, palpites: ['85', '94'], colocacao_inicial: 1, colocacao_final: 5, valor_palpite: 1, rateado: false },
      { modalidade_id: 40, palpites: ['15'], colocacao_inicial: 1, colocacao_final: 1, valor_palpite: 1, rateado: true },
    ]);
    expect(jogos[0]).not.toHaveProperty('sorteio_id');
  });

  it('limite de palpites: null ou 0 = sem limite', () => {
    expect(excedeLimitePalpites(3, null)).toBe(false);
    expect(excedeLimitePalpites(3, undefined)).toBe(false);
    expect(excedeLimitePalpites(3, 0)).toBe(false);
    expect(excedeLimitePalpites(3, 3)).toBe(false);
    expect(excedeLimitePalpites(4, 3)).toBe(true);
  });

  it('mensagem do limite igual à do backend', () => {
    expect(mensagemLimitePalpites(1)).toBe('Esta modalidade aceita no máximo 1 palpite por aposta.');
    expect(mensagemLimitePalpites(10)).toBe('Esta modalidade aceita no máximo 10 palpites por aposta.');
  });
});

describe('falha de resultado do instantâneo (A29)', () => {
  const numeros = (qtd: number) =>
    Array.from({ length: qtd }, (_, i) => ({ posicao: i + 1, numero: '1234', grupo: 9, grupo_descricao: 'COBRA' }));
  const item = (extra: Record<string, unknown> = {}) =>
    ({ instantanea: true, colocao_inicial: 1, colocao_final: 5, numeros_sorteados: numeros(5), ...extra }) as any;
  const bilhete = (sorteios: unknown[], premio_total: unknown = 0) => ({ sorteios, premio_total }) as any;

  it('resultado válido, premiado ou não, não é falha', () => {
    expect(falhaResultado(bilhete([item()], 0))).toBe(false);
    expect(falhaResultado(bilhete([item()], 4000))).toBe(false);
    expect(falhaResultado(bilhete([item()], '12.50'))).toBe(false);
    expect(falhaResultado(bilhete([item({ numeros_sorteados: numeros(5).reverse() })]))).toBe(false);
    expect(falhaResultado(bilhete([item({ colocao_final: 1 })]))).toBe(false);
  });

  it.each([
    ['ausente', undefined],
    ['nulo', null],
    ['vazio', []],
    ['não é lista', '1234,5678'],
    ['elemento nulo', [null]],
    ['número vazio', [{ posicao: 1, numero: '' }, ...numeros(5).slice(1)]],
    ['número que é objeto', [{ posicao: 1, numero: {} }, ...numeros(5).slice(1)]],
    ['número que é booleano', [{ posicao: 1, numero: false }, ...numeros(5).slice(1)]],
    ['menos números que a colocação apostada', numeros(3)],
    ['posição pulada', numeros(6).filter((n) => n.posicao !== 2)],
    ['posição repetida', [...numeros(4), numeros(1)[0]]],
  ])('números: %s', (_nome, numeros_sorteados) => {
    expect(resultadoCompleto(item({ numeros_sorteados }))).toBe(false);
    expect(falhaResultado(bilhete([item({ numeros_sorteados })], 0))).toBe(true);
    // Um item com falha basta, mesmo com prêmio em outro.
    expect(falhaResultado(bilhete([item(), item({ numeros_sorteados })], 4000))).toBe(true);
  });

  it.each([undefined, null, '', '   ', 'lixo', NaN, -1, true, false, [], 'Infinity', '0x10', '0b0'])('premio_total %p é falha', (premio) => {
    expect(falhaResultado({ ...bilhete([item()]), premio_total: premio })).toBe(true);
  });

  it('lista vazia é falha mesmo com colocação inválida', () => {
    expect(falhaResultado(bilhete([item({ colocao_final: -1, numeros_sorteados: [] })]))).toBe(true);
  });

  it('bilhete comum nunca é falha: o sorteio dele ainda não saiu', () => {
    expect(falhaResultado(bilhete([item({ instantanea: false, numeros_sorteados: [] })], undefined))).toBe(false);
    expect(falhaResultado({} as any)).toBe(false);
  });
});
