import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrinterService } from '@/services/PrinterService';
import type { ReciboColeta } from '@/types/coleta';
import { gerarLinhasRecibo } from '@/utils/coletaHelpers';

/**
 * Impressão do recibo de coleta. Guarda os lançamentos cujo recibo não saiu na hora, para a
 * primeira reimpressão em "Lançamentos do dia" sair como via original (sem a marca de 2ª via).
 */
const STORAGE_KEY = 'zooloo.coleta.recibos-nao-impressos';
const MAX_GUARDADOS = 200;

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

/** Gera e imprime; `false` em qualquer falha (recibo incompleto, impressora). Nunca lança. */
export async function imprimirRecibo(recibo: ReciboColeta, opcoes: { segundaVia?: boolean } = {}): Promise<boolean> {
  try {
    const colunas = await PrinterService.colunasDoBackend();
    return await PrinterService.printReceipt(gerarLinhasRecibo(recibo, { ...opcoes, colunas }));
  } catch {
    return false;
  }
}

/** Imprime a via original e, se falhar, registra para a reimpressão sair como original. */
export async function imprimirPrimeiraVia(recibo: ReciboColeta): Promise<boolean> {
  const ok = await imprimirRecibo(recibo);
  if (!ok) {
    const ids = await lerIds();
    if (!ids.includes(recibo.lancamento_id)) await gravarIds([...ids, recibo.lancamento_id]);
  }
  return ok;
}

/** Reimpressão: via original se a primeira nunca saiu; 2ª via nos demais casos. */
export async function reimprimirRecibo(recibo: ReciboColeta): Promise<boolean> {
  const ids = await lerIds();
  const pendente = ids.includes(recibo.lancamento_id);
  const ok = await imprimirRecibo(recibo, { segundaVia: !pendente });
  if (ok && pendente) await gravarIds(ids.filter((id) => id !== recibo.lancamento_id));
  return ok;
}
