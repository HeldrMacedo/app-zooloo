import type { BilheteRegistroResponse } from '@/types/aposta';

export type MeioPagamento = 'DINHEIRO' | 'PIX';

/** Meio liberado para o vendedor (`PagamentoRestService::meios`). */
export interface MeioDisponivel {
  codigo: MeioPagamento;
  descricao: string;
  /** Menor total aceito, em reais; `null` = sem mínimo. */
  valor_minimo: number | null;
}

/**
 * `expirada` ainda pode virar `paga`: o aviso de um pagamento feito no prazo pode chegar depois.
 * `estorno`: pago, mas sem bilhete; a banca devolve o dinheiro.
 */
export type SituacaoCobranca = 'aguardando' | 'expirada' | 'confirmando' | 'paga' | 'cancelada' | 'estorno';

/** Cobrança Pix como o backend a devolve no `registrar` e em `PagamentoRestService::status`. */
export interface CobrancaPix {
  chave_idempotencia: string;
  situacao: SituacaoCobranca;
  valor: number;
  /** Checkout da InfinitePay, só em `aguardando`. */
  url: string | null;
  segundos_restantes: number;
  motivo: string | null;
  bilhete?: BilheteRegistroResponse | null;
}

/** Resposta do `registrar` no Pix: ainda não há bilhete. */
export interface AguardandoPagamentoResponse {
  aguardando_pagamento: true;
  cobranca: CobrancaPix;
}
