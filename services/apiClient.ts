import * as Application from 'expo-application';
import { REQUEST_TIMEOUT_MS, getApiBaseUrl } from './apiConfig';
import { TipoErro, registrarInicio, registrarResultado } from './conectividade';
import { relatarFalhaApi } from './relatorioFalhas';
import { geracaoDaSessao, getToken } from './secureStorage';

export interface ApiEnvelope<T> {
  status: 'success' | 'error';
  data: T | string;
}

export class ApiError extends Error {
  constructor(
    public httpStatus: number,
    message: string,
    public payload?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * `true` quando a escrita pode ter sido gravada apesar do erro (sem conexão, tempo esgotado,
 * erro do servidor). Erro 4xx (regra de negócio, sessão) = o servidor recusou e desfez tudo.
 */
export function podeTerSidoGravado(e: unknown): boolean {
  return !(e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500);
}

interface JwtPayload {
  userid?: number | string;
  exp?: number;
  expires?: number;
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  if (typeof atob === 'function') return atob(padded);
  const { Buffer } = require('buffer');
  return Buffer.from(padded, 'base64').toString('binary');
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    return JSON.parse(base64UrlDecode(parts[1])) as JwtPayload;
  } catch {
    return null;
  }
}

export function isTokenExpiringSoon(token: string, skewSeconds = 60): boolean {
  const p = decodeJwt(token);
  if (!p) return true;
  const exp = (p.exp ?? p.expires) as number | undefined;
  if (!exp) return true;
  return exp - skewSeconds < Math.floor(Date.now() / 1000);
}

async function timedFetch(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Single-flight refresh: múltiplas chamadas concorrentes que percebem 401/expiração
 * compartilham a mesma promessa de refresh em vez de disparar várias rotações (o backend trata o
 * reuso do refresh como roubo e derruba todas as sessões). Vale por sessão: o operador novo não
 * espera o refresh do anterior.
 */
let refreshInFlight: { geracao: number; promessa: Promise<string | null> } | null = null;
type RefreshFn = () => Promise<string | null>;
let refreshFn: RefreshFn | null = null;

/**
 * Injetado pelo módulo de auth para quebrar dependência circular
 * (apiClient não importa auth.ts diretamente).
 */
export function setRefreshHandler(fn: RefreshFn) {
  refreshFn = fn;
}

/** Sessão (geração) em que uma troca de senha está em andamento. */
let renovacaoSuspensaEm: number | null = null;

/**
 * Roda a troca de senha sem refresh em paralelo: espera o que estiver em voo e impede novos na mesma
 * sessão. A troca revoga o refresh atual; reapresentá-lo depois disso revogaria também o par novo.
 */
export async function semRenovar<T>(operacao: () => Promise<T>): Promise<T> {
  while (refreshInFlight) await refreshInFlight.promessa.catch(() => null);
  const geracao = geracaoDaSessao();
  // Duas trocas juntas: a que falhasse primeiro liberaria o refresh que a outra revogou.
  if (renovacaoSuspensaEm === geracao) throw new Error('Já há uma troca de senha em andamento.');
  renovacaoSuspensaEm = geracao;
  try {
    return await operacao();
  } finally {
    if (renovacaoSuspensaEm === geracao) renovacaoSuspensaEm = null;
  }
}

export async function performRefresh(): Promise<string | null> {
  if (!refreshFn) return null;
  const geracao = geracaoDaSessao();
  if (renovacaoSuspensaEm === geracao) return null;
  if (refreshInFlight?.geracao !== geracao) {
    const atual = {
      geracao,
      promessa: refreshFn().finally(() => {
        if (refreshInFlight === atual) refreshInFlight = null;
      }),
    };
    refreshInFlight = atual;
  }
  return refreshInFlight.promessa;
}

interface CallOptions {
  /** Pular auth (login, refreshToken). */
  skipAuth?: boolean;
  /** Bearer explícito, junto com `skipAuth`: o token da sessão que está saindo, não o guardado. */
  bearer?: string;
  /** Pular retry em 401 (evita loop quando o próprio refresh dá 401). */
  skipRetry?: boolean;
  /** Timeout custom (ms). */
  timeoutMs?: number;
}

/**
 * Chamada padrão para o backend Adianti.
 * Injeta Bearer, faz refresh proativo se token expira em < 60s,
 * e retry transparente uma vez em 401.
 */
export async function apiCall<T>(
  body: Record<string, unknown>,
  opts: CallOptions = {},
): Promise<T> {
  let token: string | null = opts.bearer ?? null;
  const geracao = geracaoDaSessao();
  const inicio = registrarInicio();
  const registrar = (tipo: TipoErro | null, httpStatus: number) => {
    registrarResultado({ tipo, httpStatus, inicio, geracao });
    if (tipo === 'servidor' || tipo === 'resposta-invalida') relatarFalhaApi(tipo, httpStatus, body);
  };

  if (!opts.skipAuth) {
    token = await getToken();
    if (token && isTokenExpiringSoon(token)) {
      const refreshed = await performRefresh();
      if (refreshed) token = refreshed;
    }
    // Trocou a sessão antes do envio: 401 porque nada foi enviado (0 seria "pode ter sido gravado").
    if (geracao !== geracaoDaSessao()) throw new ApiError(401, 'A sessão mudou. Tente de novo.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  // Versão do APK (versionCode): o backend recusa a venda abaixo da versão mínima.
  if (Application.nativeBuildVersion) headers['X-App-Version'] = Application.nativeBuildVersion;

  let res: Response;
  try {
    res = await timedFetch(getApiBaseUrl(), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }, opts.timeoutMs);
  } catch (e) {
    registrar('transporte', 0);
    if (e instanceof Error && e.name === 'AbortError') {
      throw new ApiError(0, 'Tempo de conexão esgotado.');
    }
    throw new ApiError(0, 'Não foi possível conectar ao servidor.');
  }

  // Retry transparente em 401 (token revogado server-side / clock skew)
  if (res.status === 401 && !opts.skipAuth && !opts.skipRetry && geracao === geracaoDaSessao()) {
    const refreshed = await performRefresh();
    // Trocou o operador com a chamada em voo: repeti-la mandaria os dados de um com o token de outro.
    if (refreshed && geracao === geracaoDaSessao() && decodeJwt(refreshed)?.userid === (token ? decodeJwt(token)?.userid : undefined)) {
      return apiCall<T>(body, { ...opts, skipRetry: true });
    }
  }

  let envelope: ApiEnvelope<T>;
  try {
    envelope = (await res.json()) as ApiEnvelope<T>;
    if (envelope?.status !== 'success' && envelope?.status !== 'error') throw new Error('envelope');
  } catch {
    registrar(res.status >= 500 ? 'servidor' : res.status >= 400 ? 'recusa' : 'resposta-invalida', res.status);
    throw new ApiError(res.status, `Resposta inválida (HTTP ${res.status})`);
  }

  if (envelope.status !== 'success') {
    registrar(res.status >= 500 ? 'servidor' : 'recusa', res.status);
    throw new ApiError(
      res.status,
      typeof envelope.data === 'string' ? envelope.data : 'Erro na requisição',
      envelope.data,
    );
  }

  registrar(null, res.status);
  return envelope.data as T;
}
