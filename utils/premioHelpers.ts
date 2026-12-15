import type { BilheteDetalheResponse } from '@/types/aposta';
import type { ComprovantePagamento } from '@/types/premio';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { COLUNAS_CUPOM, MARCA_SEGUNDA_VIA, divisor, quebrarTexto, type OpcoesComprovante } from '@/utils/comprovante';
import { formatarDataBR } from '@/utils/datasSorteio';
import { linhaValor } from '@/utils/relatorioHelpers';

/** Colocações premiadas e valor na mesma linha; se não couberem, o valor desce (`linhaValor` cortaria a lista). */
function linhasColocacao(colocacao: string, valor: string, colunas: number): string[] {
  const rotulo = `Colocação: ${colocacao}`;
  return rotulo.length + 1 + valor.length <= colunas
    ? [linhaValor(rotulo, valor, colunas)]
    : [rotulo, linhaValor('', valor, colunas)];
}

/** Layout ESC/POS do pagamento de prêmio. Só formata o que o backend devolveu. */
export function gerarLinhasComprovantePremio(c: ComprovantePagamento, opcoes: OpcoesComprovante = {}): string[] {
  const colunas = opcoes.colunas ?? COLUNAS_CUPOM;
  return [
    'ZOOLOO - PAGAMENTO DE PRÊMIO',
    ...(opcoes.segundaVia ? [MARCA_SEGUNDA_VIA] : []),
    divisor(colunas),
    `Bilhete: ${String(c.bilhete_numero).padStart(6, '0')}`,
    `Aut: ${c.string_autorizacao}`,
    `Vendedor: ${c.vendedor_nome}`,
    `Pago em: ${formatarDataHora(c.pago_em)}`,
    divisor(colunas),
    ...c.itens.flatMap((i) => [
      `${i.extracao_descricao} ${formatarDataBR(i.data_sorteio)}`,
      `${i.modalidade_apresentacao}: ${i.palpites.join(', ')}`,
      ...linhasColocacao(i.sorteado_colocacao, formatarMoeda(i.sorteado_valor), colunas),
    ]),
    divisor(colunas),
    linhaValor('TOTAL PAGO', formatarMoeda(c.total_pago), colunas),
  ].flatMap((l) => quebrarTexto(l, colunas));
}

/**
 * Atalho de UX do detalhe do bilhete: mostra "Pagar prêmio" quando há item premiado não pago.
 * Quem decide se paga (prazo, dono) é `PremioRestService::situacao`.
 */
export function temPremioAPagar(b: Pick<BilheteDetalheResponse, 'cancelado' | 'sorteios'>): boolean {
  return b.cancelado !== 'S' && (b.sorteios ?? []).some((s) => s.sorteado === 'S' && s.sorteado_pago !== 'S');
}
