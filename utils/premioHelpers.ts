import type { BilheteDetalheResponse } from '@/types/aposta';
import type { ComprovantePagamento } from '@/types/premio';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { COLUNAS_CUPOM, DIVISOR, MARCA_SEGUNDA_VIA, type OpcoesComprovante } from '@/utils/comprovante';
import { formatarDataBR } from '@/utils/datasSorteio';
import { linhaValor } from '@/utils/relatorioHelpers';

const corta = (l: string) => l.slice(0, COLUNAS_CUPOM);

/** Layout ESC/POS do pagamento de prêmio. Só formata o que o backend devolveu. */
export function gerarLinhasComprovantePremio(c: ComprovantePagamento, opcoes: OpcoesComprovante = {}): string[] {
  return [
    'ZOOLOO - PAGAMENTO DE PRÊMIO',
    ...(opcoes.segundaVia ? [MARCA_SEGUNDA_VIA] : []),
    DIVISOR,
    `Bilhete: ${String(c.bilhete_numero).padStart(6, '0')}`,
    corta(`Aut: ${c.string_autorizacao}`),
    corta(`Vendedor: ${c.vendedor_nome}`),
    `Pago em: ${formatarDataHora(c.pago_em)}`,
    DIVISOR,
    ...c.itens.flatMap((i) => [
      corta(`${i.extracao_descricao} ${formatarDataBR(i.data_sorteio)}`),
      corta(`${i.modalidade_apresentacao}: ${i.palpites.join(', ')}`),
      linhaValor(`Colocação: ${i.sorteado_colocacao}`, formatarMoeda(i.sorteado_valor)),
    ]),
    DIVISOR,
    linhaValor('TOTAL PAGO', formatarMoeda(c.total_pago)),
  ];
}

/**
 * Atalho de UX do detalhe do bilhete: mostra "Pagar prêmio" quando há item premiado não pago.
 * Quem decide se paga (prazo, dono) é `PremioRestService::situacao`.
 */
export function temPremioAPagar(b: Pick<BilheteDetalheResponse, 'cancelado' | 'sorteios'>): boolean {
  return b.cancelado !== 'S' && (b.sorteios ?? []).some((s) => s.sorteado === 'S' && s.sorteado_pago !== 'S');
}
