import { apiCall } from '@/services/apiClient';
import { geracaoDaSessao, getUser, getVendedorId, naFila, saveVendedorId } from '@/services/secureStorage';

const usuarioLogado = async () => (await getUser<{ id?: string }>())?.id;

/**
 * `vendedor_id` da sessão atual. Sessão aberta antes de o login gravá-lo pergunta ao servidor.
 * Lança se não der para identificar: quem chama não pode concluir que não há venda pendente.
 */
export async function vendedorAtual(): Promise<number> {
  const salvo = await getVendedorId();
  if (salvo) return salvo;

  const geracao = geracaoDaSessao();
  const usuario = await usuarioLogado();
  const me = await apiCall<{ vendedor_id?: number }>({ class: 'VendedorRestService', method: 'me' });
  return naFila(async () => {
    // Só o usuário não basta: ele pode ter entrado de novo já ligado a outro vendedor.
    if (!me?.vendedor_id || geracao !== geracaoDaSessao() || (await usuarioLogado()) !== usuario) {
      throw new Error('Não foi possível identificar o vendedor.');
    }
    // Outra consulta da mesma sessão chegou antes: o vendedor da sessão não muda sem novo login.
    const gravado = await getVendedorId();
    if (gravado && gravado !== me.vendedor_id) throw new Error('Não foi possível identificar o vendedor.');
    await saveVendedorId(me.vendedor_id);
    return me.vendedor_id;
  });
}
