import AsyncStorage from '@react-native-async-storage/async-storage';
import { MSG_FALHA_IMPRESSAO, PrinterService, type ResultadoImpressao } from '@/services/PrinterService';
import type { ReciboColeta } from '@/types/coleta';
import { gerarLinhasRecibo } from '@/utils/coletaHelpers';

/**
 * Impressão do recibo de coleta. Guarda os lançamentos cujo recibo ainda não saiu, para a
 * primeira reimpressão em "Lançamentos do dia" sair como via original (sem a marca de 2ª via).
 */
const STORAGE_KEY = 'zooloo.coleta.recibos-nao-impressos';
/** Só o dia pode ser reimpresso: cabe com folga, e um lote (100) não derruba pendência antiga. */
const MAX_GUARDADOS = 1000;

async function lerIds(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const lido: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(lido) ? lido.filter((v): v is number => typeof v === 'number') : [];
  } catch {
    return [];
  }
}

async function gravarIds(ids: number[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(-MAX_GUARDADOS)));
  } catch {
    // Sem storage, a reimpressão sai como 2ª via: perde só a marca, não o recibo.
  }
}

/**
 * Uma impressão por vez: reimprimir com a original ainda na impressora espera ela terminar e sai
 * como 2ª via, em vez de sair outra original.
 */
let fila: Promise<unknown> = Promise.resolve();

function naFila<T>(acao: () => Promise<T>): Promise<T> {
  const r = fila.then(acao);
  fila = r.catch(() => {});
  return r;
}

/** Gera e imprime; diz o motivo de qualquer falha (recibo incompleto, impressora). Nunca lança. */
export async function imprimirRecibo(
  recibo: ReciboColeta,
  opcoes: { segundaVia?: boolean } = {},
): Promise<ResultadoImpressao> {
  try {
    const colunas = await PrinterService.colunasDoBackend();
    return await PrinterService.imprimir(gerarLinhasRecibo(recibo, { ...opcoes, colunas }));
  } catch {
    return { ok: false, motivo: 'erro', mensagem: MSG_FALHA_IMPRESSAO };
  }
}

/** Já saíram nesta execução do app: outra resposta do mesmo lançamento não volta a ser original. */
const impressos = new Set<number>();

/** Leitura e gravação da lista, uma de cada vez (telas e impressão mexem nela em paralelo). */
let listaEmUso: Promise<void> = Promise.resolve();

function alterarPendentes(muda: (ids: number[]) => number[]): Promise<void> {
  listaEmUso = listaEmUso.then(async () => gravarIds(muda(await lerIds())));
  return listaEmUso;
}

/** Marca os recibos como ainda não impressos. Chamar assim que o servidor responde, antes de imprimir. */
export function registrarPendentes(recibos: ReciboColeta[]): Promise<void> {
  const novos = recibos.map((r) => r.lancamento_id);
  return alterarPendentes((ids) => [...new Set([...ids, ...novos.filter((id) => !impressos.has(id))])]);
}

async function marcarImpresso(id: number): Promise<void> {
  impressos.add(id);
  await alterarPendentes((ids) => ids.filter((i) => i !== id));
}

/**
 * Imprime as vias originais, na ordem. As que falharem, ou não saírem porque o app morreu, continuam
 * pendentes (`registrarPendentes`) e a reimpressão delas ainda é a original.
 */
export function imprimirPrimeirasVias(recibos: ReciboColeta[]): Promise<ResultadoImpressao[]> {
  return naFila(async () => {
    const resultados: ResultadoImpressao[] = [];
    for (const recibo of recibos) {
      const r = await imprimirRecibo(recibo, { segundaVia: impressos.has(recibo.lancamento_id) });
      if (r.ok) await marcarImpresso(recibo.lancamento_id);
      resultados.push(r);
    }
    return resultados;
  });
}

/** Reimpressão: via original se a primeira nunca saiu; 2ª via nos demais casos. */
export function reimprimirRecibo(
  recibo: ReciboColeta,
): Promise<{ resultado: ResultadoImpressao; segundaVia: boolean }> {
  return naFila(async () => {
    await listaEmUso;
    const segundaVia = impressos.has(recibo.lancamento_id) || !(await lerIds()).includes(recibo.lancamento_id);
    const resultado = await imprimirRecibo(recibo, { segundaVia });
    if (resultado.ok) await marcarImpresso(recibo.lancamento_id);
    return { resultado, segundaVia };
  });
}
