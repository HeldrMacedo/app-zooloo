import type { ReciboColeta, SaldoPonto, TipoLancamento } from '@/types/coleta';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { COLUNAS_CUPOM, MARCA_SEGUNDA_VIA, divisor, quebrarTexto, type OpcoesComprovante } from '@/utils/comprovante';
import { linhasValor } from '@/utils/relatorioHelpers';

/** Filtro da tela de saldos: D = pontos que devem ao coletor, H = a receber, T = todos. */
export type FiltroSaldo = 'T' | 'D' | 'H';

/** Teto do backend (`Coleta::MAX_VALOR`); o backend é quem valida de verdade. */
const VALOR_MAXIMO = 9999999.99;

/**
 * Texto digitado em reais ("1.234,56", "10,5") -> número, ou `null` se vazio, zero, negativo ou
 * com mais de 2 casas. Só interpreta a digitação; quem aceita o valor é o backend.
 */
export function parseValor(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^([1-9]\d{0,2}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) return null;
  const valor = Number(limpo.replace(/\./g, '').replace(',', '.'));
  return valor > 0 && valor <= VALOR_MAXIMO ? valor : null;
}

/**
 * Chave de idempotência (até 64 caracteres, só letras, dígitos e `-`). Na coleta use
 * `chaveDaTentativa` (services/coletaChaves); na venda o prefixo é `v`.
 */
export function gerarChave(prefixo = 'c'): string {
  const aleatorio = Array.from({ length: 3 }, () => Math.random().toString(36).slice(2, 10)).join('');
  return `${prefixo}-${Date.now().toString(36)}-${aleatorio}`.slice(0, 64);
}

export function rotuloTipo(tipo: TipoLancamento): string {
  return tipo === 'coleta' ? 'Coleta' : 'Pagamento';
}

/** Legenda do saldo do ponto conforme o sinal que o backend devolveu. */
export function rotuloSaldo(saldoAtual: number): string {
  if (saldoAtual > 0) return `Deve ${formatarMoeda(saldoAtual)}`;
  if (saldoAtual < 0) return `A receber ${formatarMoeda(-saldoAtual)}`;
  return 'Quitado';
}

/**
 * Aviso quando o tipo escolhido contraria o que o saldo do ponto indica (`tipo_sugerido` do backend).
 * `null` = sem aviso (saldo zerado ou tipo igual ao sugerido).
 */
export function avisoTipoContrario(sugerido: TipoLancamento | null, escolhido: TipoLancamento): string | null {
  if (!sugerido || sugerido === escolhido) return null;
  const deveria = sugerido === 'coleta' ? 'feita uma Coleta' : 'feito um Pagamento';
  const confirma = escolhido === 'coleta' ? 'de uma Coleta' : 'de um Pagamento';
  return `O saldo indica que deveria ser ${deveria}. Confirma o lançamento ${confirma}?`;
}

export function filtrarPontos(pontos: SaldoPonto[], filtro: FiltroSaldo): SaldoPonto[] {
  if (filtro === 'D') return pontos.filter((p) => p.tipo_sugerido === 'coleta');
  if (filtro === 'H') return pontos.filter((p) => p.tipo_sugerido === 'pagamento');
  return pontos;
}

/** Layout ESC/POS do recibo de coleta/pagamento. Só formata o que o backend devolveu. */
export function gerarLinhasRecibo(r: ReciboColeta, opcoes: OpcoesComprovante = {}): string[] {
  const colunas = opcoes.colunas ?? COLUNAS_CUPOM;
  return [
    `ZOOLOO - RECIBO DE ${r.tipo === 'coleta' ? 'COLETA' : 'PAGAMENTO'}`,
    ...(opcoes.segundaVia ? [MARCA_SEGUNDA_VIA] : []),
    divisor(colunas),
    `Ponto: ${r.vendedor_nome.toUpperCase()}`,
    `Coletor: ${r.coletor_nome.toUpperCase()}`,
    `Data: ${formatarDataHora(r.data_hora)}`,
    `Recibo: ${r.lancamento_id}`,
    divisor(colunas),
    ...linhasValor(rotuloTipo(r.tipo).toUpperCase(), formatarMoeda(r.valor), colunas),
    ...(r.observacao ? [`Obs: ${r.observacao}`] : []),
    ...(r.saldo_atual !== null ? linhasValor('Saldo do ponto', formatarMoeda(r.saldo_atual), colunas) : []),
    divisor(colunas),
  ].flatMap((l) => quebrarTexto(l, colunas));
}
