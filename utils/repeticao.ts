import type { ApostaItem, ItemRepeticao, Modalidade } from '@/types/aposta';
import { ehJogoDezenas } from '@/utils/cartelaDezenas';

/**
 * "Repetir" um bilhete: transforma os itens de `BilheteRestService::repetir` em itens do carrinho.
 * O valor vem pronto do backend; o total do item é a mesma estimativa de UX das telas de venda.
 */

export interface ItensRepeticao {
  itens: Omit<ApostaItem, 'id_interno'>[];
  /** Itens que não voltam: modalidade inativa no backend ou fora da lista do app. */
  ignorados: number;
}

export const montarItensRepeticao = (
  itens: ItemRepeticao[],
  modalidades: Modalidade[],
  ignoradosNoBackend = 0,
): ItensRepeticao => {
  const porId = new Map(modalidades.map((m) => [m.id, m]));
  const montados: Omit<ApostaItem, 'id_interno'>[] = [];
  let ignorados = ignoradosNoBackend;

  for (const item of itens) {
    const modalidade = porId.get(item.modalidade_id);
    if (!modalidade || modalidade.ativa === false) {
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
  return { itens: montados, ignorados };
};

/** Aviso para o vendedor quando parte do bilhete não voltou ao carrinho. */
export const avisoIgnorados = (ignorados: number): string | null =>
  ignorados <= 0
    ? null
    : ignorados === 1
      ? '1 aposta não foi repetida: a modalidade não está mais disponível.'
      : `${ignorados} apostas não foram repetidas: as modalidades não estão mais disponíveis.`;
