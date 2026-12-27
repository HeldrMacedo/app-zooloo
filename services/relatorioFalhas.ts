import * as Sentry from '@sentry/react-native';
import * as Application from 'expo-application';
import Constants from 'expo-constants';

type Evento = Sentry.ErrorEvent;

/** A mesma falha de API é relatada uma vez neste período: a home repete a consulta a cada minuto. */
const INTERVALO_RELATO_MS = 30 * 60 * 1000;

const TAGS_PERMITIDAS = ['api_classe', 'api_metodo', 'api_status', 'api_tipo'];

let terminalId: number | null = null;
const relatadas = new Map<string, number>();

/** Terminal em uso; `null` sem sessão. O serial do aparelho nunca é enviado. */
export function identificarTerminal(id: number | null): void {
  terminalId = id;
}

/**
 * Monta o evento de novo só com campos conhecidos: o que o SDK acrescentar fica de fora. A mensagem da
 * exceção nunca vai, porque pode citar um valor; ficam o tipo e a pilha.
 */
export function sanitizarEvento(e: Evento): Evento {
  const tags: Record<string, string> = {};
  for (const t of TAGS_PERMITIDAS) if (e.tags?.[t] != null) tags[t] = String(e.tags[t]);
  if (terminalId !== null) tags.terminal_id = String(terminalId);

  return {
    type: undefined,
    event_id: e.event_id,
    timestamp: e.timestamp,
    platform: e.platform,
    level: e.level,
    release: e.release,
    dist: e.dist,
    environment: e.environment,
    fingerprint: tags.api_classe ? ['falha-api', tags.api_classe, tags.api_metodo, tags.api_status] : undefined,
    tags,
    exception: e.exception && {
      values: e.exception.values?.map((v) => ({
        type: v.type,
        mechanism: v.mechanism && { type: v.mechanism.type, handled: v.mechanism.handled },
        stacktrace: v.stacktrace && {
          frames: v.stacktrace.frames?.map((f) => ({
            function: f.function,
            filename: f.filename?.split(/[\\/]/).pop()?.split('?')[0],
            lineno: f.lineno,
            colno: f.colno,
            in_app: f.in_app,
          })),
        },
      })),
    },
  };
}

/** Liga o envio se `expo.extra.sentryDsn` estiver definido. Sem ele, nada é coletado nem enviado. */
export function iniciarRelatorios(): void {
  try {
    const dsn: unknown = Constants.expoConfig?.extra?.sentryDsn;
    if (typeof dsn !== 'string' || !dsn) return;
    const build = Application.nativeBuildVersion ?? undefined;
    Sentry.init({
      dsn,
      release: `app-zooloo@${Application.nativeApplicationVersion ?? '0'}+${build ?? '0'}`,
      dist: build,
      environment: __DEV__ ? 'dev' : 'producao',
      // O SDK nativo envia por fora do `beforeSend`: fica desligado, junto de tudo que coleta sozinho.
      enableNative: false,
      enableAutoSessionTracking: false,
      enableAutoPerformanceTracing: false,
      sendDefaultPii: false,
      maxBreadcrumbs: 0,
      defaultIntegrations: false,
      integrations: [Sentry.reactNativeErrorHandlersIntegration()],
      beforeSend: sanitizarEvento,
    });
  } catch {
    // Relatório é acessório: o app abre sem ele.
  }
}

/** Falha do servidor numa chamada REST. Só classe, método e código; nunca corpo nem mensagem. */
export function relatarFalhaApi(tipo: string, httpStatus: number, corpo: Record<string, unknown>): void {
  try {
    const nome = `${corpo.class}.${corpo.method}`;
    const chave = `${nome}:${httpStatus}`;
    const agora = Date.now();
    if (agora - (relatadas.get(chave) ?? -Infinity) < INTERVALO_RELATO_MS) return;
    relatadas.set(chave, agora);
    Sentry.captureEvent({
      level: 'error',
      exception: { values: [{ type: `Falha de API ${nome} (HTTP ${httpStatus})` }] },
      tags: {
        api_classe: String(corpo.class),
        api_metodo: String(corpo.method),
        api_status: String(httpStatus),
        api_tipo: tipo,
      },
    });
  } catch {
    // Nunca muda o resultado da operação.
  }
}

/** Zera o controle de repetição (testes). */
export function esquecerFalhas(): void {
  relatadas.clear();
}
