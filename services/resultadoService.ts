import { apiCall } from '@/services/apiClient';
import type { ResultadosResponse } from '@/types/resultado';

/** Resultados dos sorteios via `ResultadoRestService`. */
export class ResultadoService {
  /**
   * Sorteios encerrados do dia. Sem `data` o backend usa o dia dele (fuso São Paulo) e devolve
   * `hoje`/`data_minima`: a tela navega pelos dias sem depender do relógio do aparelho.
   * `filtroBanca` escolhe o jogo (1 a 4); sem ele o backend usa o Jogo do Bicho.
   */
  static async consultar(data?: string, filtroBanca?: number): Promise<ResultadosResponse> {
    return apiCall<ResultadosResponse>({
      class: 'ResultadoRestService',
      method: 'recentes',
      ...(data ? { data } : {}),
      ...(filtroBanca ? { filtro_banca: filtroBanca } : {}),
    });
  }
}
