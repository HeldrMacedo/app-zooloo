// @ts-nocheck
import { apiCall, setRefreshHandler } from '@/services/apiClient';
import { TIMEOUT_CONEXAO_MS, consultarVersao, verificarConexao } from '@/services/appVersao';
import { conectividadeAtual, esquecerConectividade, ultimoErroDaSessao } from '@/services/conectividade';
import { clearToken, novaGeracao, saveToken } from '@/services/secureStorage';

const resposta = (status, corpo) => ({ status, json: async () => corpo });
const ok = resposta(200, { status: 'success', data: {} });
const chamar = (opts = { skipAuth: true }) => apiCall({ class: 'X', method: 'y' }, opts).catch(() => {});

let agora;
beforeEach(async () => {
  jest.restoreAllMocks();
  await clearToken();
  setRefreshHandler(async () => null);
  esquecerConectividade();
  global.fetch = jest.fn();
  agora = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => agora);
});

describe('sinal de conectividade a partir de apiCall', () => {
  it('começa desconhecido', () => {
    expect(conectividadeAtual()).toMatchObject({ situacao: 'desconhecida', ultimaResposta: null, ultimaVerificacao: null });
    expect(ultimoErroDaSessao()).toBeNull();
  });

  it('sucesso marca conectado com o horário', async () => {
    fetch.mockResolvedValueOnce(ok);
    await chamar();
    expect(conectividadeAtual()).toMatchObject({ situacao: 'conectado', ultimaResposta: agora, ultimaVerificacao: agora });
  });

  it('falha de transporte e recuperação', async () => {
    fetch.mockResolvedValueOnce(ok);
    await chamar();
    agora += 1000;
    fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    await chamar();
    expect(conectividadeAtual()).toMatchObject({ situacao: 'sem-conexao', ultimaResposta: agora - 1000, ultimaVerificacao: agora });
    expect(ultimoErroDaSessao()).toMatchObject({ tipo: 'transporte', httpStatus: 0, em: agora });
    fetch.mockResolvedValueOnce(ok);
    await chamar();
    expect(conectividadeAtual().situacao).toBe('conectado');
  });

  it('5xx e resposta que não é do backend = indisponível', async () => {
    fetch.mockResolvedValueOnce(resposta(503, { status: 'error', data: 'x' }));
    await chamar();
    expect(conectividadeAtual().situacao).toBe('indisponivel');
    expect(ultimoErroDaSessao()).toMatchObject({ tipo: 'servidor', httpStatus: 503 });
    // Portal de Wi-Fi: 200 com HTML não prova que o Zooloo respondeu.
    fetch.mockResolvedValueOnce({ status: 200, json: async () => { throw new Error('html'); } });
    await chamar();
    expect(conectividadeAtual().situacao).toBe('indisponivel');
    expect(ultimoErroDaSessao()).toMatchObject({ tipo: 'resposta-invalida', httpStatus: 200 });
  });

  it.each([401, 422])('%i = conectado, recusa sem a mensagem do servidor', async (status) => {
    fetch.mockResolvedValueOnce(resposta(status, { status: 'error', data: 'palpite 1234 recusado' }));
    await chamar();
    expect(conectividadeAtual().situacao).toBe('conectado');
    expect(ultimoErroDaSessao()).toMatchObject({ tipo: 'recusa', httpStatus: status });
    expect(JSON.stringify(ultimoErroDaSessao())).not.toContain('1234');
  });

  it('falha antiga não derruba o sinal de uma resposta mais nova', async () => {
    let falhar;
    fetch.mockReturnValueOnce(new Promise((_, r) => { falhar = r; }));
    const lenta = chamar();
    agora += 5000;
    fetch.mockResolvedValueOnce(ok);
    await chamar();
    falhar(new TypeError('Network request failed'));
    await lenta;
    expect(conectividadeAtual().situacao).toBe('conectado');
  });

  it('relógio atrasado não esconde a queda', async () => {
    fetch.mockResolvedValueOnce(ok);
    await chamar();
    agora -= 500_000;
    fetch.mockRejectedValueOnce(new TypeError('rede'));
    await chamar();
    expect(conectividadeAtual().situacao).toBe('sem-conexao');
  });

  it.each([403, 429])('%i de proxy, sem JSON, conta como conectado', async (status) => {
    fetch.mockResolvedValueOnce({ status, json: async () => { throw new Error('html'); } });
    await chamar();
    expect(conectividadeAtual().situacao).toBe('conectado');
    expect(ultimoErroDaSessao()).toMatchObject({ tipo: 'recusa', httpStatus: status });
  });

  it.each([[null], [{}], [[]]])('200 com corpo %j não é resposta do backend', async (corpo) => {
    fetch.mockResolvedValueOnce(resposta(200, corpo));
    await expect(apiCall({ class: 'X', method: 'y' }, { skipAuth: true })).rejects.toMatchObject({ name: 'ApiError', httpStatus: 200 });
    expect(conectividadeAtual().situacao).toBe('indisponivel');
  });

  it('troca de operador limpa o erro, e o de chamada anterior não aparece', async () => {
    fetch.mockResolvedValueOnce(resposta(422, { status: 'error', data: 'x' }));
    await chamar();
    novaGeracao();
    expect(ultimoErroDaSessao()).toBeNull();

    let responder;
    fetch.mockReturnValueOnce(new Promise((r) => { responder = r; }));
    const antiga = chamar();
    await Promise.resolve();
    novaGeracao();
    responder(resposta(422, { status: 'error', data: 'x' }));
    await antiga;
    expect(ultimoErroDaSessao()).toBeNull();
  });

  it('401 recuperado pelo refresh não vira erro', async () => {
    const jwt = `h.${Buffer.from(JSON.stringify({ userid: 1, exp: 9e9 })).toString('base64url')}.s`;
    await saveToken(jwt);
    setRefreshHandler(async () => jwt);
    fetch.mockResolvedValueOnce(resposta(401, { status: 'error', data: 'x' })).mockResolvedValueOnce(ok);
    await chamar({});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(conectividadeAtual().situacao).toBe('conectado');
    expect(ultimoErroDaSessao()).toBeNull();
  });
});

describe('verificarConexao', () => {
  it('usa só o endpoint público, com uma chamada por vez, e nunca lança', async () => {
    let falhar;
    fetch.mockReturnValueOnce(new Promise((_, r) => { falhar = r; }));
    const a = verificarConexao();
    const b = verificarConexao();
    const versao = consultarVersao().catch(() => 'falhou');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ class: 'AppVersaoRestService', method: 'info' });
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
    falhar(new TypeError('x'));
    await expect(Promise.all([a, b])).resolves.toBeDefined();
    expect(await versao).toBe('falhou');

    fetch.mockResolvedValueOnce(ok);
    await verificarConexao();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('desiste em 5 s mesmo entrando numa checagem de versão mais lenta', async () => {
    jest.useFakeTimers();
    let responder;
    fetch.mockReturnValueOnce(new Promise((r) => { responder = r; }));
    const versao = consultarVersao();
    const p = verificarConexao();
    expect(fetch).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(5000);
    await p;
    expect(conectividadeAtual().situacao).toBe('sem-conexao');
    responder(ok);
    await versao;
    expect(conectividadeAtual().situacao).toBe('conectado');
    jest.useRealTimers();
  });

  it('desiste em 5 s', async () => {
    jest.useFakeTimers();
    fetch.mockImplementation((_, { signal }) => new Promise((_r, rej) => {
      signal.addEventListener('abort', () => rej(Object.assign(new Error('a'), { name: 'AbortError' })));
    }));
    const p = verificarConexao();
    expect(TIMEOUT_CONEXAO_MS).toBe(5000);
    await jest.advanceTimersByTimeAsync(5000);
    await p;
    expect(conectividadeAtual().situacao).toBe('sem-conexao');
    jest.useRealTimers();
  });
});
