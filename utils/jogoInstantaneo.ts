import type { ApostaItem, BilheteRegistroResponse, JogoPayload } from '@/types/aposta';

/**
 * Jogos instantâneos (Milhar, Centena, Dezena e Grupo): o backend sorteia no ato da venda e
 * devolve o resultado no bilhete. Aqui só o que o app precisa para montar a venda e a pule; as
 * regras valem no backend (`JogoInstantaneo`). Ver docs/references/backend-zooloo.md.
 */

/** `int_jogo.filtro_banca` dos quatro jogos: o tipo de jogo "Mod. Instantânea". */
export const FILTRO_BANCA_INSTANTANEO = 5;

export const ehJogoInstantaneo = (filtroBanca: number): boolean => filtroBanca === FILTRO_BANCA_INSTANTANEO;

/** Bilhete com item da extração instantânea (não cancela; pule com o resultado). */
export const bilheteInstantaneo = (bilhete: Pick<BilheteRegistroResponse, 'sorteios'>): boolean =>
  (bilhete.sorteios ?? []).some((s) => s.instantanea === true);

/** Um jogo por item, sem `sorteio_id`: cada item ganha o seu sorteio na gravação. */
export const montarJogosInstantaneos = (itens: ApostaItem[]): JogoPayload[] =>
  itens.map((item) => ({
    modalidade_id: item.modalidade.id,
    palpites: item.palpites,
    colocacao_inicial: item.colocacao_inicial,
    colocacao_final: item.colocacao_final,
    valor_palpite: item.valor_palpite,
    rateado: item.bitT_rateado,
  }));

/** `cad_modalidade.qtd_max_palpites` (JB comum e instantâneo): nulo ou 0 = sem limite. */
export const excedeLimitePalpites = (quantidade: number, maximo: number | null | undefined): boolean =>
  !!maximo && maximo > 0 && quantidade > maximo;

/** Mesmo texto do backend (`JogoInstantaneo::validarQuantidade`). */
export const mensagemLimitePalpites = (maximo: number): string =>
  `Esta modalidade aceita no máximo ${maximo === 1 ? '1 palpite' : `${maximo} palpites`} por aposta.`;
