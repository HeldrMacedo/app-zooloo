import { apiCall } from '@/services/apiClient';
import { ApostaService } from '@/services/apostaService';
import type {
  BilheteCancelamentoResponse,
  BilheteDetalheResponse,
  BilheteListaResponse,
  BilheteRepeticaoResponse,
  SituacaoBilhete,
} from '@/types/aposta';
import { montarItensRepeticao, type ItensRepeticao } from '@/utils/repeticao';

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

  /**
   * Itens do bilhete prontos para o carrinho ("Repetir"). Os dados vêm do backend
   * (`BilheteRestService::repetir`); a modalidade completa sai de `ModalidadeRestService::listar`.
   */
  static async itensParaRepetir(bilheteId: number): Promise<ItensRepeticao> {
    const r = await apiCall<BilheteRepeticaoResponse>({
      class: 'BilheteRestService',
      method: 'repetir',
      bilhete_id: bilheteId,
      formato: 2,
    });
    const jogos = [...new Set(r.itens.map((i) => i.filtro_banca))];
    const modalidades = (await Promise.all(jogos.map((j) => ApostaService.listarModalidades(j)))).flat();
    return montarItensRepeticao(r.itens, modalidades, r.ignorados, r.avisos, r.ratear_extracoes, r.avisos_sem_divisao);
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
