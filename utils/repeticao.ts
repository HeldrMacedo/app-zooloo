import type { ApostaItem, ItemRepeticao, Modalidade } from '@/types/aposta';
import { calcularTotalAposta } from '@/utils/apostaHelpers';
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
  /** Só no bilhete dividido entre extrações: os mesmos itens com o valor de uma extração. */
  semDivisao?: Omit<ApostaItem, 'id_interno'>[];
  /** Limites que valem só para `semDivisao`. */
  avisosSemDivisao?: string[];
}

/** Estimativa do item, com a mesma conta da tela de prêmios. */
const totalDoItem = (
  { filtro_banca, valor_palpite, palpites, colocacao_inicial, colocacao_final, rateado }: ItemRepeticao,
  modalidade: Modalidade,
): number => {
  // Cartela é cobrada uma vez.
  if (ehJogoDezenas(filtro_banca)) return valor_palpite;
  // Duque e terno: o intervalo é a janela do jogo, não multiplica a aposta.
  const janela = (modalidade.qtd_colocacao_premio ?? 1) > 1;
  return (
    calcularTotalAposta(valor_palpite, colocacao_inicial, colocacao_final, rateado || janela) *
    palpites.length
  );
};

/** Se algum número do item está hoje com cotação 0 (a cartela de dezenas não usa cotação por palpite). */
const temNumeroIndisponivel = (item: ItemRepeticao, modalidade: Modalidade): boolean =>
  !ehJogoDezenas(item.filtro_banca) &&
  item.palpites.some(
    (p) => palpiteIndisponivel(p, modalidade.palpites_cotados ?? [], modalidade.sigla) !== null,
  );

export const montarItensRepeticao = (
  itens: ItemRepeticao[],
  modalidades: Modalidade[],
  ignoradosNoBackend = 0,
  avisos: string[] = [],
  dividido = false,
  avisosSemDivisao: string[] = [],
): ItensRepeticao => {
  const porId = new Map(modalidades.map((m) => [m.id, m]));
  const montados: Omit<ApostaItem, 'id_interno'>[] = [];
  const semDivisao: Omit<ApostaItem, 'id_interno'>[] = [];
  let ignorados = ignoradosNoBackend;
  const montar = (item: ItemRepeticao, modalidade: Modalidade) => ({
    filtro_banca: item.filtro_banca,
    modalidade,
    palpites: item.palpites,
    colocacao_inicial: item.colocacao_inicial,
    colocacao_final: item.colocacao_final,
    valor_palpite: item.valor_palpite,
    total_item: totalDoItem(item, modalidade),
    bitT_rateado: item.rateado,
  });

  for (const item of itens) {
    const modalidade = porId.get(item.modalidade_id);
    if (!modalidade || modalidade.ativa === false || temNumeroIndisponivel(item, modalidade)) {
      ignorados++;
      continue;
    }
    montados.push(montar(item, modalidade));
    if (dividido) {
      semDivisao.push(
        montar(
          {
            ...item,
            valor_palpite: item.valor_por_extracao ?? item.valor_palpite,
            rateado: true,
          },
          modalidade,
        ),
      );
    }
  }
  return {
    itens: montados,
    ignorados,
    avisos,
    ...(semDivisao.length > 0 ? { semDivisao, avisosSemDivisao } : {}),
  };
};

/** Tudo o que o vendedor precisa saber antes de incluir os itens no carrinho. */
export const avisosDaRepeticao = ({ ignorados, avisos }: ItensRepeticao): string[] => {
  const fora = avisoIgnorados(ignorados);
  return fora ? [fora, ...avisos] : avisos;
};

/**
 * O que entra no carrinho. A chave "Ratear" vale para o carrinho inteiro: o bilhete dividido só volta com o
 * valor digitado e a chave ligada se o carrinho está vazio; senão, volta com o valor de uma extração.
 */
export const repeticaoParaCarrinho = (repeticao: ItensRepeticao, carrinhoVazio: boolean) => {
  const { itens, semDivisao } = repeticao;
  const avisos = avisosDaRepeticao(repeticao);
  if (!semDivisao) return { itens, ratear: false, avisos };
  return carrinhoVazio
    ? {
        itens,
        ratear: true,
        avisos: [
          'O valor foi dividido entre as extrações: a chave "Ratear" volta ligada. Com uma extração só, o valor vai inteiro nela.',
          ...avisos,
        ],
      }
    : {
        itens: semDivisao,
        ratear: false,
        avisos: [
          'O valor foi dividido entre as extrações, mas o carrinho já tem apostas: cada uma volta com o valor de uma extração. Confira o total.',
          ...avisos,
          ...(repeticao.avisosSemDivisao ?? []),
        ],
      };
};

/** Aviso para o vendedor quando parte do bilhete não voltou ao carrinho. */
export const avisoIgnorados = (ignorados: number): string | null =>
  ignorados <= 0
    ? null
    : ignorados === 1
      ? '1 aposta não foi repetida: a modalidade ou o número não está mais disponível.'
      : `${ignorados} apostas não foram repetidas: a modalidade ou o número não está mais disponível.`;
