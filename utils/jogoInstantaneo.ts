import type { ApostaItem, BilheteRegistroResponse, JogoPayload, SorteioDetalhe } from '@/types/aposta';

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

/**
 * Os números do item chegaram: posições 1, 2, 3... sem buraco, até pelo menos a colocação apostada.
 * Só confere a entrega. A resposta não traz `qtd_premios`: faltar número além da colocação apostada
 * passa despercebido.
 */
export const resultadoCompleto = (s: Pick<SorteioDetalhe, 'numeros_sorteados' | 'colocao_final'>): boolean => {
  const numeros: unknown = s.numeros_sorteados;
  if (!Array.isArray(numeros) || numeros.length < Math.max(1, Number(s.colocao_final) || 1)) return false;
  if (numeros.some((n) => typeof n?.numero !== 'string' || n.numero.trim() === '')) return false;
  const posicoes = new Set(numeros.map((n) => n.posicao));
  return numeros.every((_, i) => posicoes.has(i + 1));
};

const premioValido = (premio: unknown): boolean =>
  (typeof premio === 'number' || typeof premio === 'string') && /^\d+(\.\d+)?$/.test(String(premio).trim());

/**
 * Bilhete instantâneo registrado cujo resultado não chegou inteiro (item sem números ou bilhete sem
 * `premio_total`). Não é derrota: a tela oferece reler o bilhete, sem refazer a venda.
 */
export const falhaResultado = (bilhete: Pick<BilheteRegistroResponse, 'sorteios' | 'premio_total'>): boolean =>
  bilheteInstantaneo(bilhete) &&
  (!premioValido(bilhete.premio_total) ||
    (bilhete.sorteios ?? []).some((s) => s.instantanea === true && !resultadoCompleto(s)));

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
