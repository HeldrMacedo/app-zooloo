import type { ApostaItem, Extracao, JogoPayload } from '@/types/aposta';
import { ehJogoDezenas } from '@/utils/cartelaDezenas';
import { ehJogoInstantaneo } from '@/utils/jogoInstantaneo';

export const calcularTotalAposta = (
  valor: number,
  colocacaoInicial: number,
  colocacaoFinal: number,
  bitT_rateado: boolean
): number => {
  if (valor <= 0) return 0;
  if (colocacaoInicial > colocacaoFinal) return 0;

  const qtdPremios = colocacaoFinal - colocacaoInicial + 1;

  if (bitT_rateado) {
    // Se for rateado, o valor total do item é exatamente o valor digitado.
    return valor;
  } else {
    // Se for 'Por Cada', o valor total é o valor multiplicado pela quantidade de prêmios.
    return valor * qtdPremios;
  }
};

export const parsePalpitesPosicionais = (palpites: string[]): string => {
  // O backend espera a string separada por vírgula. 
  // Na Fase 0 confirmaremos se existem zeros à esquerda ou outros paddings.
  // Por enquanto (MVP Milhar), unimos com vírgula.
  return palpites.join(',');
};

/** Retorna a data atual no fuso horário local no formato YYYY-MM-DD (evitando timezone skew do toISOString). */
export const getHojeLocalDate = (date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Motivo para a extração não aceitar o carrinho, ou `null`. Antecipa o
 * `validarColocacaoDaExtracao` do backend: no JB comum a colocação final vai até a
 * `premiacao_maxima`. Cartela (colocação fixa no backend) e instantâneo ficam de fora.
 */
export const extracaoAceitaItens = (
  { premiacao_maxima: maxima }: Pick<Extracao, 'premiacao_maxima'>,
  itens: ApostaItem[],
): string | null => {
  if (maxima === undefined) return null;
  const excede = itens.some((item) => {
    const filtro = item.filtro_banca ?? 1;
    return !ehJogoDezenas(filtro) && !ehJogoInstantaneo(filtro) && item.colocacao_final > maxima;
  });
  return excede ? `Paga até o ${maxima}º prêmio` : null;
};

/**
 * Monta os jogos do bilhete para BilheteRestService::registrar: um por extração × item, ou um por
 * item no rateio entre extrações (o servidor divide o valor digitado e distribui os centavos).
 * O backend calcula total_sorteio e valor_palpites a partir de valor_palpite + rateado.
 */
export const montarJogosPayload = (
  itens: ApostaItem[],
  sorteioIds: number[],
  ratearExtracoes: boolean
): JogoPayload[] => {
  const jogosNo = (destino: Pick<JogoPayload, 'sorteio_id' | 'ratear_sorteios'>) =>
    itens.map((item) => ({
      ...destino,
      modalidade_id: item.modalidade.id,
      palpites: item.palpites,
      colocacao_inicial: item.colocacao_inicial,
      colocacao_final: item.colocacao_final,
      valor_palpite: item.valor_palpite,
      rateado: item.bitT_rateado,
    }));
  if (ratearExtracoes && sorteioIds.length > 1) return jogosNo({ ratear_sorteios: sorteioIds });
  return sorteioIds.flatMap((sorteio_id) => jogosNo({ sorteio_id }));
};
