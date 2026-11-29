import { apiCall } from '@/services/apiClient';
import type { FechamentoDiaResponse, ResumoCaixaResponse } from '@/types/relatorio';

export interface ResumoParams {
  /** AAAA-MM-DD */
  dataInicio: string;
  /** AAAA-MM-DD */
  dataFim: string;
}

/** Relatórios do vendedor via `CaixaRestService`. O backend calcula todos os valores. */
export class RelatorioService {
  static async resumo(params: ResumoParams): Promise<ResumoCaixaResponse> {
    return apiCall<ResumoCaixaResponse>({
      class: 'CaixaRestService',
      method: 'resumo',
      data_inicio: params.dataInicio,
      data_fim: params.dataFim,
    });
  }

  static async situacaoFechamento(): Promise<FechamentoDiaResponse> {
    return apiCall<FechamentoDiaResponse>({ class: 'FechamentoDiaRestService', method: 'situacao' });
  }

  /**
   * Fecha o dia de hoje e **bloqueia novas vendas** até amanhã. Idempotente: com o dia já
   * fechado devolve o mesmo fechamento (mais o resumo), sem efeito colateral.
   */
  static async fecharDia(): Promise<FechamentoDiaResponse> {
    return apiCall<FechamentoDiaResponse>({ class: 'FechamentoDiaRestService', method: 'fechar' });
  }
}
