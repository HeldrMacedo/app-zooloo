import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ApostaItem, BilheteRegistroPayload } from '@/types/aposta';

/**
 * Venda enviada que ainda não teve resposta definitiva do servidor (ADR-001).
 *
 * Gravada antes de a requisição sair e apagada quando o servidor confirma ou recusa. Se a rede
 * cai no meio, ela fica: reenviar usa a mesma chave (o backend devolve o bilhete já gravado em
 * vez de criar outro). Fica no AsyncStorage para sobreviver a fechar/reiniciar o app.
 */
export interface VendaPendente {
  chave: string;
  /** Payload enviado, já com `chave_idempotencia`: o reenvio manda exatamente o mesmo. */
  payload: BilheteRegistroPayload;
  /** Itens do carrinho no envio, para devolvê-los se a venda não tiver sido registrada. */
  itens: ApostaItem[];
  em: number;
}

const STORAGE_KEY = 'zooloo.venda.pendente';

function valida(v: unknown): v is VendaPendente {
  const p = v as VendaPendente | null;
  return (
    !!p &&
    typeof p.chave === 'string' &&
    p.payload?.data?.chave_idempotencia === p.chave &&
    Array.isArray(p.itens)
  );
}

export async function carregarVendaPendente(): Promise<VendaPendente | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const lido: unknown = raw ? JSON.parse(raw) : null;
    return valida(lido) ? lido : null;
  } catch {
    return null;
  }
}

/** Grava antes do envio. Falha aqui impede a venda: sem a chave salva, um reinício a perderia. */
export async function salvarVendaPendente(venda: VendaPendente): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(venda));
}

export async function limparVendaPendente(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Pendência que não sai do storage só pede uma nova checagem pelo servidor no próximo uso.
  }
}
