import type { ApostaItem, BilheteRegistroResponse } from '@/types/aposta';
import {
  FILTRO_BANCA_INSTANTANEO,
  bilheteInstantaneo,
  ehJogoInstantaneo,
  excedeLimitePalpites,
  mensagemLimitePalpites,
  montarJogosInstantaneos,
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
