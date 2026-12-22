import type { ApostaItem, ItemRepeticao, Modalidade } from '@/types/aposta';
import { ehJogoDezenas } from '@/utils/cartelaDezenas';
import { palpiteIndisponivel } from '@/utils/palpiteRegras';

/**
 * "Repetir" um bilhete: transforma os itens de `BilheteRestService::repetir` em itens do carrinho.
 * O valor vem pronto do backend; o total do item é a mesma estimativa de UX das telas de venda.
 */

export interface ItensRepeticao {
  itens: Omit<ApostaItem, 'id_interno'>[];
  /** Itens que não voltam: modalidade inativa ou fora da lista do app, ou número com cotação 0. */
  ignorados: number;
  /** `avisos` do backend: o que a repetição não reproduz como na venda original. */
  avisos: string[];
}

/** Se algum número do item está hoje com cotação 0 (a cartela de dezenas não usa cotação por palpite). */
const temNumeroIndisponivel = (item: ItemRepeticao, modalidade: Modalidade): boolean =>
  !ehJogoDezenas(item.filtro_banca) &&
  item.palpites.some((p) => palpiteIndisponivel(p, modalidade.palpites_cotados ?? [], modalidade.sigla) !== null);

export const montarItensRepeticao = (
  itens: ItemRepeticao[],
  modalidades: Modalidade[],
  ignoradosNoBackend = 0,
  avisos: string[] = [],
): ItensRepeticao => {
  const porId = new Map(modalidades.map((m) => [m.id, m]));
  const montados: Omit<ApostaItem, 'id_interno'>[] = [];
  let ignorados = ignoradosNoBackend;

  for (const item of itens) {
    const modalidade = porId.get(item.modalidade_id);
    if (!modalidade || modalidade.ativa === false || temNumeroIndisponivel(item, modalidade)) {
      ignorados++;
      continue;
    }
    montados.push({
      filtro_banca: item.filtro_banca,
      modalidade,
      palpites: item.palpites,
      colocacao_inicial: item.colocacao_inicial,
      colocacao_final: item.colocacao_final,
      valor_palpite: item.valor_palpite,
      // Cartela é cobrada uma vez; nos demais o valor rateado vale por palpite.
      total_item: ehJogoDezenas(item.filtro_banca) ? item.valor_palpite : item.valor_palpite * item.palpites.length,
      bitT_rateado: item.rateado,
    });
  }
  return { itens: montados, ignorados, avisos };
};

/** Tudo o que o vendedor precisa saber antes de incluir os itens no carrinho. */
export const avisosDaRepeticao = ({ ignorados, avisos }: ItensRepeticao): string[] => {
  const fora = avisoIgnorados(ignorados);
  return fora ? [fora, ...avisos] : avisos;
};

/** Aviso para o vendedor quando parte do bilhete não voltou ao carrinho. */
export const avisoIgnorados = (ignorados: number): string | null =>
  ignorados <= 0
    ? null
    : ignorados === 1
      ? '1 aposta não foi repetida: a modalidade ou o número não está mais disponível.'
      : `${ignorados} apostas não foram repetidas: a modalidade ou o número não está mais disponível.`;
