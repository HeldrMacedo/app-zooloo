import { apiCall } from '@/services/apiClient';
import type { ComprovantePagamento, SituacaoPremio } from '@/types/premio';

/** Pagamento de bilhete premiado via `PremioRestService`. Só o vendedor que vendeu paga. */
export class PremioService {
  static async situacao(bilheteId: number): Promise<SituacaoPremio> {
    return apiCall<SituacaoPremio>({ class: 'PremioRestService', method: 'situacao', bilhete_id: bilheteId });
  }

  /**
   * `versao` = `versao_pagamento` da consulta que o operador confirmou: se o servidor já tem outro
   * conjunto de prêmios, recusa (422 `Prêmio alterado, consulte novamente`). Reenviar com a mesma
   * `chave` devolve o comprovante já gravado (`reenvio: true`).
   */
  static async pagar(bilheteId: number, chave: string, versao: string): Promise<ComprovantePagamento> {
    return apiCall<ComprovantePagamento>({
      class: 'PremioRestService',
      method: 'pagar',
      bilhete_id: bilheteId,
      chave_idempotencia: chave,
      versao_pagamento: versao,
    });
  }
}
