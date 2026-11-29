import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError } from '@/services/apiClient';
import type { TipoLancamento } from '@/types/coleta';
import { gerarChave } from '@/utils/coletaHelpers';

/**
 * Chaves de idempotência de lançamentos de coleta ainda sem resposta de sucesso.
 *
 * Enquanto a chave de uma assinatura (ponto + tipo + valor) estiver pendente, tentar de novo usa a
 * mesma chave: se o servidor gravou e a resposta se perdeu, o reenvio devolve o recibo original em
 * vez de duplicar o dinheiro. Fica no AsyncStorage para sobreviver a fechar/reiniciar o app. O
 * backend guarda a chave para sempre; a validade aqui só limita quanto tempo uma repetição
 * proposital do mesmo valor fica "presa" a uma tentativa antiga sem resposta.
 */
const STORAGE_KEY = 'zooloo.coleta.chaves-pendentes';
export const VALIDADE_CHAVE_MS = 24 * 60 * 60 * 1000;

type Pendentes = Record<string, { chave: string; em: number }>;
let cache: Pendentes | null = null;

async function pendentes(agora: number): Promise<Pendentes> {
  if (cache === null) {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const lido: unknown = raw ? JSON.parse(raw) : {};
      cache = lido && typeof lido === 'object' ? (lido as Pendentes) : {};
    } catch {
      cache = {};
    }
  }
  for (const [assinatura, p] of Object.entries(cache)) {
    if (!p || typeof p.chave !== 'string' || agora - p.em >= VALIDADE_CHAVE_MS) delete cache[assinatura];
  }
  return cache;
}

async function salvar(): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cache ?? {}));
  } catch {
    // Sem storage a chave ainda vale nesta sessão (cache em memória).
  }
}

/**
 * Identifica o lançamento para reaproveitar a chave. Mesmos campos que o backend compara no
 * reenvio (ponto, tipo e valor); a observação fica de fora porque o backend a ignora.
 */
export function assinaturaLancamento(vendedorId: number, tipo: TipoLancamento, valor: number): string {
  return `${vendedorId}|${tipo}|${Math.round(valor * 100)}`;
}

/** Chave da tentativa; gravada no storage antes de devolver (antes de a requisição sair). */
export async function chaveDaTentativa(assinatura: string, agora: number = Date.now()): Promise<string> {
  const mapa = await pendentes(agora);
  const atual = mapa[assinatura];
  if (atual) return atual.chave;
  const chave = gerarChave();
  mapa[assinatura] = { chave, em: agora };
  await salvar();
  return chave;
}

/** Libera as chaves (sucesso, ou recusa do servidor em que nada foi gravado). */
export async function liberarChaves(assinaturas: string[]): Promise<void> {
  const mapa = await pendentes(Date.now());
  assinaturas.forEach((a) => delete mapa[a]);
  await salvar();
}

/** Só para testes: zera memória e storage. */
export async function limparChavesPendentes(): Promise<void> {
  cache = null;
  await AsyncStorage.removeItem(STORAGE_KEY);
}

/**
 * `true` quando o lançamento pode ter sido gravado apesar do erro (sem conexão, tempo esgotado,
 * erro do servidor). Erro 4xx (regra de negócio, sessão) = o servidor recusou e desfez tudo.
 */
export function podeTerSidoGravado(e: unknown): boolean {
  return !(e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500);
}

export const AVISO_TALVEZ_GRAVADO =
  'O lançamento pode ter sido gravado. Confira em Lançamentos do dia antes de mudar o valor. ' +
  'Tentar de novo com o mesmo ponto, tipo e valor não duplica.';
