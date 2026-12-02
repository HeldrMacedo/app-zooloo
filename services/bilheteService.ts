import { apiCall } from '@/services/apiClient';
import type {
  BilheteCancelamentoResponse,
  BilheteDetalheResponse,
  BilheteListaResponse,
  SituacaoBilhete,
} from '@/types/aposta';

export interface ListaBilhetesParams {
  /** AAAA-MM-DD */
  dataInicio: string;
  /** AAAA-MM-DD */
  dataFim: string;
  situacao?: SituacaoBilhete;
  pagina?: number;
  porPagina?: number;
}

/** Pós-venda: consulta, 2ª via e cancelamento via `BilheteRestService`. */
export class BilheteService {
  static async lista(params: ListaBilhetesParams): Promise<BilheteListaResponse> {
    return apiCall<BilheteListaResponse>({
      class: 'BilheteRestService',
      method: 'lista',
      data_inicio: params.dataInicio,
      data_fim: params.dataFim,
      situacao: params.situacao ?? 'todos',
      pagina: params.pagina ?? 1,
      por_pagina: params.porPagina ?? 20,
    });
  }

  /**
   * Com `reimprimir: true` o backend valida permissão/limite e **registra** a reimpressão:
   * só use quando o vendedor realmente for imprimir.
   */
  static async detalhe(
    bilheteId: number,
    opts: { reimprimir?: boolean } = {},
  ): Promise<BilheteDetalheResponse> {
    return apiCall<BilheteDetalheResponse>({
      class: 'BilheteRestService',
      method: 'detalhe',
      bilhete_id: bilheteId,
      ...(opts.reimprimir ? { reimprimir: 1 } : {}),
    });
  }

  /**
   * Bilhete pelo código de autorização do pule (lido do QR Code ou digitado). O backend
   * normaliza e responde 422 com a mensagem (`Bilhete não encontrado`, código inválido).
   */
  static async porAutorizacao(autorizacao: string): Promise<BilheteDetalheResponse> {
    return apiCall<BilheteDetalheResponse>({
      class: 'BilheteRestService',
      method: 'porAutorizacao',
      autorizacao,
    });
  }

  static async cancelar(bilheteId: number, motivo: string): Promise<BilheteCancelamentoResponse> {
    return apiCall<BilheteCancelamentoResponse>({
      class: 'BilheteRestService',
      method: 'cancelar',
      bilhete_id: bilheteId,
      data: { motivo },
    });
  }
}
