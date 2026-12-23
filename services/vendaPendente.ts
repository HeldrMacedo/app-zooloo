import AsyncStorage from '@react-native-async-storage/async-storage';
import { getBancaId } from '@/services/apiConfig';
import { vendedorAtual } from '@/services/vendedorAtual';
import type { ApostaItem, BilheteRegistroPayload } from '@/types/aposta';

/** De quem é a venda. O terminal é só registro: ver `chaveStorage`. */
export interface DonoVenda {
  banca: string;
  vendedor_id: number;
  terminal_id: number;
}

/**
 * Venda enviada que ainda não teve resposta definitiva do servidor (ADR-001).
 *
 * Gravada antes de a requisição sair e apagada quando o servidor confirma ou recusa. Se a rede
 * cai no meio, ela fica: reenviar usa a mesma chave (o backend devolve o bilhete já gravado em
 * vez de criar outro). Fica no AsyncStorage para sobreviver a fechar/reiniciar o app.
 */
export interface VendaPendente {
  chave: string;
  dono: DonoVenda;
  /** Payload enviado, já com `chave_idempotencia`: o reenvio manda exatamente o mesmo. */
  payload: BilheteRegistroPayload;
  /** Itens do carrinho no envio, para devolvê-los se a venda não tiver sido registrada. */
  itens: ApostaItem[];
  em: number;
  /** Total do bilhete estimado na tela no envio (extrações e rateio). Ausente em tentativa antiga. */
  totalEstimado?: number;
}

/** Registro anterior ao dono por vendedor: só sai quando o servidor prova de quem é. */
export type VendaAntiga = Omit<VendaPendente, 'dono'>;

const CHAVE_ANTIGA = 'zooloo.venda.pendente';
const PREFIXO = 'zooloo.venda.pendente.v2';

/**
 * Um registro por banca e vendedor (ADR-003). O terminal fica fora da chave: o servidor consulta
 * por vendedor, e um terminal recadastrado esconderia a pendência e permitiria vender de novo.
 */
const chaveStorage = (banca: string, vendedorId: number) => `${PREFIXO}:${banca}|${vendedorId}`;

/** Identidade da sessão atual, para marcar o dono de uma venda nova ou conferir uma salva. */
export async function donoAtual(terminalId: number): Promise<DonoVenda> {
  return { banca: getBancaId(), vendedor_id: await vendedorAtual(), terminal_id: terminalId };
}

/** O que o servidor aceita: fora disso não há como reenviar nem descartar. */
const FORMATO_CHAVE = /^[A-Za-z0-9-]{8,64}$/;

function ler<T extends VendaAntiga = VendaPendente>(raw: string | null): T | null {
  try {
    const p = (raw ? JSON.parse(raw) : null) as T | null;
    return p &&
      typeof p.chave === 'string' &&
      FORMATO_CHAVE.test(p.chave) &&
      p.payload?.data?.chave_idempotencia === p.chave &&
      Array.isArray(p.itens)
      ? p
      : null;
  } catch {
    return null;
  }
}

/** Registro do lugar deste vendedor. Sem dono ou de outro, não daria para reenviar nem descartar: ilegível. */
function lerDoDono(raw: string | null, banca: string, vendedorId: number): VendaPendente | null {
  const venda = ler<VendaPendente>(raw);
  return venda?.dono?.banca === banca && venda.dono.vendedor_id === vendedorId ? venda : null;
}

/** Pendência do vendedor logado. Falha ao identificar ou ler lança: não é o mesmo que não haver. */
export async function carregarVendaPendente(): Promise<VendaPendente | null> {
  const banca = getBancaId();
  const vendedorId = await vendedorAtual();
  return lerDoDono(await AsyncStorage.getItem(chaveStorage(banca, vendedorId)), banca, vendedorId);
}

export async function carregarVendaAntiga(): Promise<VendaAntiga | null> {
  return ler<VendaAntiga>(await AsyncStorage.getItem(CHAVE_ANTIGA));
}

/** Chave da venda num registro que o JSON não abre mais; `''` se nem ela sobrou. */
function chaveNoTexto(raw: string): string {
  const achar = (campo: string) => raw.match(new RegExp(`"${campo}"\\s*:\\s*"([A-Za-z0-9-]{8,64})"`))?.[1];
  return achar('chave_idempotencia') ?? achar('chave') ?? '';
}

/**
 * Códigos (chave da venda) dos registros ilegíveis do vendedor logado, no lugar normal ou já
 * guardados à parte, e do registro antigo sem dono. Só servem para o suporte procurar no servidor.
 */
export async function codigosIlegiveis(): Promise<string[]> {
  const banca = getBancaId();
  const vendedorId = await vendedorAtual();
  const chave = chaveStorage(banca, vendedorId);
  const guardados = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(`${chave}:ilegivel:`));
  const registros = await AsyncStorage.multiGet([CHAVE_ANTIGA, chave, ...guardados]);
  const codigos = registros.flatMap(([lugar, raw]) => {
    const legivel = lugar === CHAVE_ANTIGA ? ler(raw) : lerDoDono(raw, banca, vendedorId);
    return raw && !legivel ? [chaveNoTexto(raw)] : [];
  });
  return [...new Set(codigos)];
}

export async function limparVendaAntiga(): Promise<void> {
  await AsyncStorage.removeItem(CHAVE_ANTIGA);
}

// Gravar e apagar em fila: ler e decidir não pode intercalar com outra escrita.
let fila: Promise<unknown> = Promise.resolve();
function emFila<T>(tarefa: () => Promise<T>): Promise<T> {
  const vez = fila.then(tarefa, tarefa);
  fila = vez.catch(() => {});
  return vez;
}

const ouvintes = new Set<() => void>();
const avisarMudanca = () => ouvintes.forEach((ouvinte) => ouvinte());

/** Chama a cada pendência gravada ou apagada. Devolve a função que para de observar. */
export function aoMudarPendencia(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** Grava antes do envio. Falha aqui impede a venda: sem a chave salva, um reinício a perderia. */
export async function salvarVendaPendente(venda: VendaPendente): Promise<void> {
  const chave = chaveStorage(venda.dono.banca, venda.dono.vendedor_id);
  await emFila(async () => {
    const raw = await AsyncStorage.getItem(chave);
    const salva = lerDoDono(raw, venda.dono.banca, venda.dono.vendedor_id);
    if (salva && salva.chave !== venda.chave) {
      throw new Error('Há uma venda sem confirmação. Resolva no carrinho antes de vender.');
    }
    // Ilegível: não dá para reenviar, mas também não se joga fora.
    if (raw && !salva) await AsyncStorage.setItem(`${chave}:ilegivel:${venda.em}`, raw);
    await AsyncStorage.setItem(chave, JSON.stringify(venda));
  });
  avisarMudanca();
}

/** Apaga só a tentativa informada: resposta atrasada não leva outra junto. */
export async function limparVendaPendente(venda: VendaPendente): Promise<void> {
  const chave = chaveStorage(venda.dono.banca, venda.dono.vendedor_id);
  await emFila(async () => {
    if (ler(await AsyncStorage.getItem(chave))?.chave === venda.chave) {
      await AsyncStorage.removeItem(chave);
      avisarMudanca();
    }
  }).catch(() => {
    // Pendência que não sai do storage só pede uma nova checagem pelo servidor no próximo uso.
  });
}
