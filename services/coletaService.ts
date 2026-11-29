import { apiCall } from '@/services/apiClient';
import type {
  LancamentosResponse,
  LancarResponse,
  NovoLancamento,
  SaldosResponse,
} from '@/types/coleta';

/**
 * Coleta via `ColetaRestService` (só o coletor/gerente acessa). O backend calcula saldos e
 * valida carteira, tipo e valor; o app só envia e relê. `data` omitida = hoje no servidor.
 */
export class ColetaService {
  static async saldos(data?: string): Promise<SaldosResponse> {
    return apiCall<SaldosResponse>({ class: 'ColetaRestService', method: 'saldos', ...(data ? { data } : {}) });
  }

  static async lancamentos(data?: string): Promise<LancamentosResponse> {
    return apiCall<LancamentosResponse>({
      class: 'ColetaRestService',
      method: 'lancamentos',
      ...(data ? { data } : {}),
    });
  }

  /**
   * Grava o lote (individual = lote de 1), tudo ou nada. Idempotente por `chave`: reenviar o
   * mesmo item (falha de rede) devolve o recibo original com `repetido: true`.
   */
  static async lancar(lancamentos: NovoLancamento[]): Promise<LancarResponse> {
    return apiCall<LancarResponse>({ class: 'ColetaRestService', method: 'lancar', lancamentos });
  }

  /** Só o próprio coletor e só no dia do lançamento. */
  static async excluir(lancamentoId: number): Promise<{ excluido: boolean; lancamento_id: number }> {
    return apiCall<{ excluido: boolean; lancamento_id: number }>({
      class: 'ColetaRestService',
      method: 'excluir',
      lancamento_id: lancamentoId,
    });
  }
}
