import { apiCall } from '@/services/apiClient';
import type { FechamentoDiaResponse, ResumoCaixaResponse } from '@/types/relatorio';
import type { PeriodoBilhetes } from '@/utils/bilheteHelpers';

/**
 * Período pedido ao backend. "Hoje" vai sem datas e "7/30 dias" vão como `dias`: o backend
 * resolve com a data dele, então um aparelho com relógio/fuso errado não muda o dia do relatório.
 */
const PARAMS_DO_PERIODO: Record<PeriodoBilhetes, { dias?: number }> = {
  hoje: {},
  '7dias': { dias: 7 },
  '30dias': { dias: 30 },
};

/** Faixa livre escolhida no calendário (AAAA-MM-DD). */
export type FaixaRelatorio = { data_inicio: string; data_fim: string };

/** Relatórios do vendedor via `CaixaRestService`. O backend calcula todos os valores. */
export class RelatorioService {
  static async resumo(periodo: PeriodoBilhetes | FaixaRelatorio): Promise<ResumoCaixaResponse> {
    return apiCall<ResumoCaixaResponse>({
      class: 'CaixaRestService',
      method: 'resumo',
      ...(typeof periodo === 'string' ? PARAMS_DO_PERIODO[periodo] : periodo),
    });
  }

  /** Só leitura. Com o dia fechado traz o `resumo` gravado no fechamento (reimpressão). */
  static async situacaoFechamento(): Promise<FechamentoDiaResponse> {
    return apiCall<FechamentoDiaResponse>({ class: 'FechamentoDiaRestService', method: 'situacao' });
  }

  /**
   * Fecha o dia e **bloqueia novas vendas** até amanhã. `data` é o dia que o usuário confirmou
   * na tela: se o servidor já estiver em outro dia, recusa (422 "O dia mudou...") sem fechar.
   * Idempotente: com o dia já fechado devolve o mesmo fechamento (`ja_fechado: true`).
   */
  static async fecharDia(data: string): Promise<FechamentoDiaResponse> {
    return apiCall<FechamentoDiaResponse>({ class: 'FechamentoDiaRestService', method: 'fechar', data });
  }
}
