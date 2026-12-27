// @ts-nocheck
import Constants from 'expo-constants';
import * as Sentry from '@sentry/react-native';
import { apiCall } from '@/services/apiClient';
import { esquecerFalhas, identificarTerminal, iniciarRelatorios, relatarFalhaApi, sanitizarEvento } from '@/services/relatorioFalhas';

const extra = Constants.expoConfig.extra;

beforeEach(() => {
  jest.clearAllMocks();
  Sentry.captureEvent.mockReset();
  esquecerFalhas();
  extra.sentryDsn = 'https://chave@exemplo.invalid/1';
});
afterEach(() => { delete extra.sentryDsn; });

describe('iniciarRelatorios', () => {
  it('sem DSN não liga nada', () => {
    delete extra.sentryDsn;
    iniciarRelatorios();
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('com DSN liga só o capturador de exceções, com a versão do APK', () => {
    iniciarRelatorios();
    expect(Sentry.init.mock.calls[0][0]).toMatchObject({
      dsn: 'https://chave@exemplo.invalid/1',
      dist: '5',
      enableNative: false,
      sendDefaultPii: false,
      defaultIntegrations: false,
      enableAutoSessionTracking: false,
      maxBreadcrumbs: 0,
      beforeSend: sanitizarEvento,
    });
  });

  it.each([[true], [{}], [7]])('DSN inválido (%j) não impede o app de abrir', (dsn) => {
    extra.sentryDsn = dsn;
    expect(() => iniciarRelatorios()).not.toThrow();
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it('falha ao iniciar não derruba o app', () => {
    Sentry.init.mockImplementationOnce(() => { throw new Error('x'); });
    expect(() => iniciarRelatorios()).not.toThrow();
  });
});

describe('sanitizarEvento', () => {
  const SEGREDO = 'eyJtoken-1234-chave';
  const evento = {
    event_id: 'e1',
    release: 'r',
    dist: '5',
    message: SEGREDO,
    fingerprint: [SEGREDO],
    user: { id: SEGREDO },
    request: { headers: { Authorization: SEGREDO }, data: SEGREDO },
    extra: { corpo: SEGREDO },
    breadcrumbs: [{ message: SEGREDO }],
    contexts: { qualquer: SEGREDO },
    tags: { api_classe: 'BilheteRestService', serial: SEGREDO },
    exception: {
      values: [{
        type: 'ApiError',
        value: SEGREDO,
        mechanism: { type: 'onerror', handled: false, data: { x: SEGREDO } },
        stacktrace: { frames: [{ function: 'registrar', filename: '/data/user/0/app/index.android.bundle', lineno: 1, colno: 2, vars: { token: SEGREDO }, context_line: SEGREDO }] },
      }],
    },
  };

  it('só deixa passar os campos conhecidos', () => {
    identificarTerminal(9);
    const limpo = sanitizarEvento(evento);
    expect(JSON.stringify(limpo)).not.toContain(SEGREDO);
    expect(limpo).toMatchObject({
      event_id: 'e1',
      release: 'r',
      dist: '5',
      tags: { api_classe: 'BilheteRestService', terminal_id: '9' },
      exception: { values: [{ type: 'ApiError', stacktrace: { frames: [{ function: 'registrar', filename: 'index.android.bundle', lineno: 1, colno: 2 }] } }] },
    });
    identificarTerminal(null);
    expect(sanitizarEvento(evento).tags).toEqual({ api_classe: 'BilheteRestService' });
  });

  it('nem a mensagem de erro de código passa: pode citar um valor', () => {
    const e = { exception: { values: [{ type: 'TypeError', value: `${SEGREDO} is not a function` }] } };
    expect(JSON.stringify(sanitizarEvento(e))).not.toContain(SEGREDO);
  });

  it('agrupa a falha de API por método e código', () => {
    const tags = { api_classe: 'A', api_metodo: 'b', api_status: '500' };
    expect(sanitizarEvento({ tags }).fingerprint).toEqual(['falha-api', 'A', 'b', '500']);
    expect(sanitizarEvento({}).fingerprint).toBeUndefined();
  });
});

describe('falha de API', () => {
  const falhar = (status, metodo = 'registrar') => {
    global.fetch = jest.fn().mockResolvedValue({ status, json: async () => ({ status: 'error', data: 'segredo' }) });
    return apiCall({ class: 'BilheteRestService', method: metodo, palpite: '1234' }, { skipAuth: true }).catch((e) => e);
  };

  it('5xx relata classe, método e código, uma vez por período', async () => {
    await falhar(500);
    await falhar(500);
    expect(Sentry.captureEvent).toHaveBeenCalledTimes(1);
    expect(Sentry.captureEvent.mock.calls[0][0].tags).toEqual({
      api_classe: 'BilheteRestService', api_metodo: 'registrar', api_status: '500', api_tipo: 'servidor',
    });
    expect(JSON.stringify(Sentry.captureEvent.mock.calls)).not.toMatch(/segredo|1234/);
    await falhar(500, 'cancelar');
    expect(Sentry.captureEvent).toHaveBeenCalledTimes(2);
  });

  it('recusa e falta de rede não são relatadas', async () => {
    await falhar(422);
    global.fetch = jest.fn().mockRejectedValue(new TypeError('rede'));
    await apiCall({ class: 'X', method: 'y' }, { skipAuth: true }).catch(() => {});
    expect(Sentry.captureEvent).not.toHaveBeenCalled();
  });

  it('erro no envio não muda o erro da operação', async () => {
    Sentry.captureEvent.mockImplementation(() => { throw new Error('sentry fora'); });
    expect(await falhar(500)).toMatchObject({ name: 'ApiError', httpStatus: 500 });
    expect(() => relatarFalhaApi('servidor', 500, {})).not.toThrow();
  });
});
