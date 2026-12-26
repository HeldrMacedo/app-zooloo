import { apiCall } from '@/services/apiClient';
import type { VendaPendente } from '@/services/vendaPendente';
import type { CobrancaPix, MeioDisponivel } from '@/types/pagamento';

/** Meios de pagamento e situação do Pix via `PagamentoRestService`. Toda regra de status é do backend. */
export class PagamentoService {
  static async listarMeios(): Promise<MeioDisponivel[]> {
    const r = await apiCall<{ meios: MeioDisponivel[] }>({ class: 'PagamentoRestService', method: 'meios' });
    return r.meios;
  }

  /** Situação da cobrança. Não mexe na pendência: quem mostra o comprovante é que a encerra. */
  static async consultarPix(venda: VendaPendente): Promise<CobrancaPix> {
    return apiCall<CobrancaPix>({
      class: 'PagamentoRestService',
      method: 'status',
      chave_idempotencia: venda.chave,
      vendedor_esperado: venda.dono.vendedor_id,
    });
  }
}
