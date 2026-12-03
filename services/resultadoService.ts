import { apiCall } from '@/services/apiClient';
import type { ResultadosResponse } from '@/types/resultado';

/** Resultados dos sorteios do Jogo do Bicho via `ResultadoRestService`. */
export class ResultadoService {
  /**
   * Sorteios encerrados do dia. Sem `data` o backend usa o dia dele (fuso São Paulo) e devolve
   * `hoje`/`data_minima`: a tela navega pelos dias sem depender do relógio do aparelho.
   */
  static async consultar(data?: string): Promise<ResultadosResponse> {
    return apiCall<ResultadosResponse>({
      class: 'ResultadoRestService',
      method: 'recentes',
      ...(data ? { data } : {}),
    });
  }
}
