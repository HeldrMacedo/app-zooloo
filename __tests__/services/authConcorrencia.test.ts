// @ts-nocheck
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { apiCall } from '../../services/apiClient';
import AuthService from '../../services/auth';
import { getColetor, getRefreshToken, getToken, getUser, naFila } from '../../services/secureStorage';
import { vendedorAtual } from '../../services/vendedorAtual';

jest.mock('../../services/deviceSerial', () => ({ getDeviceSerial: jest.fn(async () => 'serial') }));

// Base fixa: o mesmo `jwt(...)` chamado em segundos diferentes tem de dar o mesmo token.
let base = Math.floor(Date.now() / 1000);
const jwt = (userid: string, exp = 86400, jti = '') => {
  const parte = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${parte({ alg: 'HS256' })}.${parte({ userid, jti, exp: base + exp })}.sig`;
};
const resposta = (data: unknown, status = 200) => ({
  status,
  json: async () => ({ status: status === 200 ? 'success' : 'error', data }),
});
const coletor = { coletor_id: 4, nome: 'C', area_id: 1, outras_areas: 'N' };
const sessao = (id: string, extra = {}) => ({
  success: true,
  message: 'ok',
  user: { id, login: id },
  token: jwt(id),
  refresh_token: `refresh-${id}`,
  ...extra,
});

/** Servidor em que cada método responde só quando o teste manda. */
let esperas: Record<string, ((r: unknown) => void)[]>;
const chamadas = (metodo: string) =>
  (global.fetch as jest.Mock).mock.calls.filter(([, init]) => JSON.parse(init.body).method === metodo);
const tique = () => new Promise((r) => setTimeout(r, 0));
async function responder(metodo: string, r: unknown) {
  for (let i = 0; i < 50 && !esperas[metodo]?.length; i++) await tique();
  esperas[metodo].shift()(r);
}
async function entrar(id: string, extra = {}) {
  const p = AuthService.login({ login: id, password: 'x' });
  await responder('login', resposta(sessao(id, extra)));
  return p;
}
async function sair() {
  const p = AuthService.logout();
  await responder('logout', resposta({ success: true }));
  return p;
}

beforeEach(async () => {
  (SecureStore as any).__reset?.();
  await AsyncStorage.clear();
  esperas = {};
  global.fetch = jest.fn(
    (_url, init) =>
      new Promise((ok) => {
        const { method } = JSON.parse(init.body);
        (esperas[method] ??= []).push(ok);
      }),
  );
});

describe('refresh atrasado', () => {
  const novos = { success: true, token: jwt('1', 86400, 'novo'), refresh_token: 'refresh-1b' };

  it.each([
    ['com tokens novos', resposta(novos)],
    ['com recusa', resposta('revogado', 401)],
  ])('%s, depois do logout, não reabre a sessão nem avisa queda', async (_n, r) => {
    await entrar('1');
    const caiu = jest.fn();
    const parar = AuthService.aoEncerrarSessao(caiu);
    const refresh = AuthService.refreshToken();
    await tique();
    await sair();
    await responder('refreshToken', r);

    expect(await refresh).toBeNull();
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
    expect(caiu).not.toHaveBeenCalled();
    parar();
  });

  it.each([
    ['com tokens novos', resposta(novos)],
    ['com recusa', resposta('revogado', 401)],
  ])('%s, depois do login de outro operador, não toca na sessão nova', async (_n, r) => {
    await entrar('1');
    const refresh = AuthService.refreshToken();
    await tique();
    await sair();
    await entrar('2');
    await responder('refreshToken', r);

    expect(await refresh).toBeNull();
    expect(await getToken()).toBe(jwt('2'));
    expect(await getRefreshToken()).toBe('refresh-2');
    expect((await getUser())?.id).toBe('2');
  });

  it('logout pedido no meio da gravação do refresh vence', async () => {
    await entrar('1');
    let saida;
    const original = (SecureStore.setItemAsync as jest.Mock).getMockImplementation();
    (SecureStore.setItemAsync as jest.Mock).mockImplementationOnce(async (...a) => {
      saida = AuthService.logout();
      return original(...a);
    });
    const refresh = AuthService.refreshToken();
    await responder('refreshToken', resposta(novos));
    expect(await refresh).toBeNull();
    // O par recém-gravado é o que o servidor precisa revogar: pedem o logout e o refresh descartado.
    await responder('logout', resposta({ success: true }));
    await responder('logout', resposta({ success: true }));
    await saida;

    expect(chamadas('logout').map(([, i]) => JSON.parse(i.body).refresh_token)).toEqual(['refresh-1b', 'refresh-1b']);
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });

  it('operador novo não espera o refresh do anterior', async () => {
    await entrar('1', { token: jwt('1', 40) });
    const antiga = apiCall({ class: 'X', method: 'a' });
    const recusada = expect(antiga).rejects.toMatchObject({ httpStatus: 401 });
    await tique();
    await sair();
    await entrar('2', { token: jwt('2', 40) });
    const nova = apiCall({ class: 'X', method: 'b' });
    for (let i = 0; i < 20; i++) await tique();
    expect(chamadas('refreshToken')).toHaveLength(2);

    esperas.refreshToken[1](resposta({ success: true, token: jwt('2'), refresh_token: 'refresh-2b' }));
    await responder('b', resposta('ok'));
    expect(await nova).toBe('ok');
    await responder('refreshToken', resposta(novos));
    // A chamada do operador que saiu nem chega a ser enviada.
    await recusada;
    expect(chamadas('a')).toHaveLength(0);
    expect(await getRefreshToken()).toBe('refresh-2b');
  });
});

describe('chamada em voo na troca de operador', () => {
  it('401 da sessão anterior não renova nem repete com a sessão nova', async () => {
    await entrar('1');
    const antiga = apiCall({ class: 'X', method: 'a' });
    const recusada = expect(antiga).rejects.toMatchObject({ httpStatus: 401 });
    await tique();
    await sair();
    await entrar('1', { refresh_token: 'refresh-1-novo' });
    await responder('a', resposta('expirado', 401));
    await recusada;
    expect(chamadas('a')).toHaveLength(1);
    expect(chamadas('refreshToken')).toHaveLength(0);
  });

  it('refresh pedido durante a gravação da troca de senha espera e usa o refresh novo', async () => {
    await entrar('1');
    let refresh;
    const original = (SecureStore.setItemAsync as jest.Mock).getMockImplementation();
    (SecureStore.setItemAsync as jest.Mock).mockImplementationOnce(async (...a) => {
      refresh = AuthService.refreshToken();
      for (let i = 0; i < 5; i++) await tique();
      return original(...a);
    });
    const troca = AuthService.trocarSenha('a', 'b');
    await responder('trocarSenha', resposta({ success: true, token: jwt('1', 500), refresh_token: 'pos-troca' }));
    await troca;
    await responder('refreshToken', resposta('fora', 503));
    await refresh;
    expect(JSON.parse(chamadas('refreshToken')[0][1].body).refresh_token).toBe('pos-troca');
  });
});

describe('gravação que falha no meio', () => {
  const falharNaGravacao = (n: number) => {
    const original = (SecureStore.setItemAsync as jest.Mock).getMockImplementation();
    for (let i = 1; i < n; i++) (SecureStore.setItemAsync as jest.Mock).mockImplementationOnce(original);
    (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('disco cheio'));
  };
  const vazio = async () => {
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
    expect(await getUser()).toBeNull();
  };

  it('no refresh encerra a sessão: nem par misto, nem o anterior', async () => {
    await entrar('1');
    const caiu = jest.fn();
    const parar = AuthService.aoEncerrarSessao(caiu);
    falharNaGravacao(2);
    const refresh = AuthService.refreshToken();
    await responder('refreshToken', resposta({ success: true, token: jwt('1', 9), refresh_token: 'r2' }));

    expect(await refresh).toBeNull();
    await vazio();
    expect(caiu).toHaveBeenCalledTimes(1);
    parar();
  });

  it.each([
    ['refresh', () => AuthService.refreshToken(), 'refreshToken'],
    ['troca de senha', () => AuthService.trocarSenha('a', 'b').catch(() => null), 'trocarSenha'],
  ])('%s: releitura que falha depois da resposta encerra a sessão', async (_n, pedir, metodo) => {
    await entrar('1');
    const p = pedir();
    for (let i = 0; i < 50 && !esperas[metodo]?.length; i++) await tique();
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('cofre indisponível'));
    await responder(metodo, resposta({ success: true, token: jwt('1', 9), refresh_token: 'r2' }));
    expect(await p).toBeFalsy();
    await vazio();
  });

  it('no login não deixa nada do operador novo nem do anterior', async () => {
    await entrar('1');
    falharNaGravacao(2);
    await expect(entrar('2')).rejects.toThrow('disco cheio');
    await vazio();
  });

  it('na troca de senha encerra a sessão e avisa', async () => {
    await entrar('1');
    falharNaGravacao(2);
    const troca = AuthService.trocarSenha('a', 'b');
    const erro = expect(troca).rejects.toThrow('senha nova');
    await responder('trocarSenha', resposta({ success: true, token: jwt('1', 9), refresh_token: 'r2' }));
    await erro;
    await vazio();
  });

  it('não trava a fila: o próximo login funciona', async () => {
    falharNaGravacao(1);
    await expect(entrar('1')).rejects.toThrow();
    await entrar('2');
    expect(await getToken()).toBe(jwt('2'));
  });
});

describe('login, logout e troca de senha', () => {
  it('login que responde depois de outro login é descartado', async () => {
    const a = AuthService.login({ login: '1', password: 'x' });
    const b = AuthService.login({ login: '2', password: 'x' });
    const erro = expect(a).rejects.toThrow('sessão mudou');
    for (let i = 0; i < 20; i++) await tique();
    esperas.login[1](resposta(sessao('2')));
    await b;
    esperas.login[0](resposta(sessao('1')));
    await erro;
    expect((await getUser())?.id).toBe('2');
    expect(await getToken()).toBe(jwt('2'));
  });

  it('com dois logins em voo vale o último pedido, mesmo que o primeiro responda antes', async () => {
    const a = AuthService.login({ login: '1', password: 'x' });
    const erro = expect(a).rejects.toThrow('sessão mudou');
    const b = AuthService.login({ login: '2', password: 'x' });
    for (let i = 0; i < 20; i++) await tique();
    esperas.login[0](resposta(sessao('1')));
    await erro;
    expect(await getToken()).toBeNull();
    esperas.login[1](resposta(sessao('2')));
    await b;
    expect((await getUser())?.id).toBe('2');
  });

  it('logout apaga o aparelho sem esperar o servidor', async () => {
    await entrar('1');
    const saida = AuthService.logout();
    for (let i = 0; i < 20; i++) await tique();
    expect(await getToken()).toBeNull();
    await responder('logout', resposta({ success: true }));
    await saida;
  });

  it('troca de senha espera o refresh em voo antes de sair', async () => {
    await entrar('1', { token: jwt('1', 40) });
    const outra = apiCall({ class: 'X', method: 'a' });
    for (let i = 0; i < 20; i++) await tique();
    const troca = AuthService.trocarSenha('a', 'b');
    for (let i = 0; i < 20; i++) await tique();
    expect(chamadas('trocarSenha')).toHaveLength(0);

    await responder('refreshToken', resposta({ success: true, token: jwt('1', 700), refresh_token: 'r2' }));
    await responder('a', resposta('ok'));
    await outra;
    await responder('trocarSenha', resposta({ success: true, token: jwt('1', 500), refresh_token: 'pos-troca' }));
    await troca;
    expect(await getRefreshToken()).toBe('pos-troca');
  });

  it('401 de outra chamada durante a troca de senha não reusa o refresh que a troca revogou', async () => {
    await entrar('1');
    const troca = AuthService.trocarSenha('a', 'b');
    const outra = apiCall({ class: 'X', method: 'a' });
    const recusada = expect(outra).rejects.toMatchObject({ httpStatus: 401 });
    await responder('a', resposta('revogado', 401));
    await recusada;
    await responder('trocarSenha', resposta({ success: true, token: jwt('1', 500), refresh_token: 'pos-troca' }));
    await troca;
    expect(chamadas('refreshToken')).toHaveLength(0);
    expect(await getRefreshToken()).toBe('pos-troca');
  });

  it('segunda troca de senha simultânea é recusada sem liberar o refresh', async () => {
    await entrar('1');
    const troca = AuthService.trocarSenha('a', 'b');
    await tique();
    await expect(AuthService.trocarSenha('a', 'c')).rejects.toThrow('em andamento');
    const outra = expect(apiCall({ class: 'X', method: 'a' })).rejects.toMatchObject({ httpStatus: 401 });
    await responder('a', resposta('revogado', 401));
    await outra;
    await responder('trocarSenha', resposta({ success: true, token: jwt('1', 500), refresh_token: 'pos-troca' }));
    await troca;
    expect(chamadas('refreshToken')).toHaveLength(0);
    expect(await getRefreshToken()).toBe('pos-troca');
  });

  it('troca de senha com access vencido renova e repete', async () => {
    await entrar('1', { token: jwt('1', -10) });
    const troca = AuthService.trocarSenha('a', 'b');
    await responder('trocarSenha', resposta('Token expirado', 401));
    await responder('refreshToken', resposta({ success: true, token: jwt('1', 700), refresh_token: 'r2' }));
    await responder('trocarSenha', resposta({ success: true, token: jwt('1', 500), refresh_token: 'pos-troca' }));
    await troca;
    expect(chamadas('trocarSenha')[1][1].headers.Authorization).toBe(`Bearer ${jwt('1', 700)}`);
    expect(await getRefreshToken()).toBe('pos-troca');
  });

  it('troca de senha não sai com as credenciais de quem entrou depois', async () => {
    await entrar('1');
    const original = (AsyncStorage.getItem as jest.Mock).getMockImplementation();
    let soltar;
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(async (k) => {
      const v = await original(k);
      await new Promise((r) => (soltar = r));
      return v;
    });
    const troca = AuthService.trocarSenha('a', 'b');
    const erro = expect(troca).rejects.toThrow('sessão mudou');
    await tique();
    await sair();
    await entrar('2');
    soltar();
    await erro;
    expect(chamadas('trocarSenha')).toHaveLength(0);
  });

  it('login ultrapassado no meio da gravação não deixa a sessão no aparelho', async () => {
    let b;
    const original = (SecureStore.setItemAsync as jest.Mock).getMockImplementation();
    (SecureStore.setItemAsync as jest.Mock).mockImplementationOnce(async (...a) => {
      b = expect(AuthService.login({ login: '2', password: 'errada' })).rejects.toThrow('inválida');
      return original(...a);
    });
    await expect(entrar('1')).rejects.toThrow('sessão mudou');
    await responder('login', resposta({ success: false, message: 'senha inválida' }));
    await b;
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
    expect(await getUser()).toBeNull();
  });

  it('migração do token antigo não o traz de volta depois do logout', async () => {
    await AsyncStorage.setItem('userToken', 'legado');
    let soltar;
    naFila(() => new Promise((r) => (soltar = r)));
    const leitura = getToken();
    const saida = AuthService.logout();
    for (let i = 0; i < 20; i++) await tique();
    soltar();
    await leitura;
    await responder('logout', resposta({ success: true }));
    await saida;
    expect(await getToken()).toBeNull();
  });

  it('vendedor consultado antes do logout não é gravado depois', async () => {
    await entrar('1');
    const consulta = vendedorAtual();
    const erro = expect(consulta).rejects.toThrow('identificar');
    await tique();
    await sair();
    await responder('me', resposta({ vendedor_id: 7 }));
    await erro;
    expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBeNull();
  });
});

describe('revogação no servidor', () => {
  const corpo = ([, init]) => JSON.parse(init.body);
  const bearer = ([, init]) => init.headers.Authorization;
  const esperarChamadas = async (metodo: string, n: number) => {
    for (let i = 0; i < 50 && chamadas(metodo).length < n; i++) await tique();
    expect(chamadas(metodo)).toHaveLength(n);
  };
  const novos = { success: true, token: jwt('1', 700, 'novo'), refresh_token: 'refresh-1b' };

  it('logout manda o próprio access como Bearer', async () => {
    await entrar('1');
    await sair();
    expect(bearer(chamadas('logout')[0])).toBe(`Bearer ${jwt('1')}`);
    expect(corpo(chamadas('logout')[0]).refresh_token).toBe('refresh-1');
  });

  it('logout com access recusado renova o par e revoga o novo, sem gravar nada', async () => {
    await entrar('1', { refresh_token: 'refresh-nunca-enviado' });
    const saida = AuthService.logout();
    await responder('logout', resposta('Token expirado', 401));
    await responder('refreshToken', resposta(novos));
    await responder('logout', resposta({ success: true }));
    await saida;
    expect(bearer(chamadas('logout')[1])).toBe(`Bearer ${novos.token}`);
    expect(corpo(chamadas('logout')[1]).refresh_token).toBe('refresh-1b');
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });

  it('logout recusado não reapresenta um refresh já enviado (reuso derrubaria os outros aparelhos)', async () => {
    await entrar('1');
    const refresh = AuthService.refreshToken();
    await esperarChamadas('refreshToken', 1);
    const saida = AuthService.logout();
    await responder('logout', resposta('Token revogado', 401));
    await saida;
    expect(chamadas('refreshToken')).toHaveLength(1);
    // O par que chega depois é revogado.
    await responder('refreshToken', resposta(novos));
    expect(await refresh).toBeNull();
    await esperarChamadas('logout', 2);
    expect(bearer(chamadas('logout')[1])).toBe(`Bearer ${novos.token}`);
    expect(corpo(chamadas('logout')[1]).refresh_token).toBe('refresh-1b');
  });

  it('par de troca de senha descartado é revogado', async () => {
    await entrar('1');
    const troca = AuthService.trocarSenha('a', 'b');
    await esperarChamadas('trocarSenha', 1);
    await sair();
    await responder('trocarSenha', resposta(novos));
    await troca;
    await esperarChamadas('logout', 2);
    expect(corpo(chamadas('logout')[1]).refresh_token).toBe('refresh-1b');
  });

  it('par de login descartado é revogado', async () => {
    const a = expect(AuthService.login({ login: '1', password: 'x' })).rejects.toThrow('sessão mudou');
    const b = AuthService.login({ login: '2', password: 'x' });
    await responder('login', resposta(sessao('1')));
    await a;
    await responder('login', resposta(sessao('2')));
    await b;
    await esperarChamadas('logout', 1);
    expect(corpo(chamadas('logout')[0]).refresh_token).toBe('refresh-1');
    expect(await getRefreshToken()).toBe('refresh-2');
  });

  it('abertura: token revogado no servidor renova; refresh também recusado pede login', async () => {
    await entrar('1');
    const abertura = AuthService.isAuthenticated();
    await responder('validateToken', resposta('Token revogado', 401));
    expect(bearer(chamadas('validateToken')[0])).toBe(`Bearer ${jwt('1')}`);
    await responder('refreshToken', resposta(novos));
    expect(await abertura).toBe(true);

    const outra = AuthService.isAuthenticated();
    await responder('validateToken', resposta('Token revogado', 401));
    await responder('refreshToken', resposta('revogado', 401));
    expect(await outra).toBe(false);
    expect(await getToken()).toBeNull();
  });

  it.each([429, 500, 503])('abertura: HTTP %s confia no exp local', async (status) => {
    await entrar('1');
    const abertura = AuthService.isAuthenticated();
    await responder('validateToken', resposta('x', status));
    expect(await abertura).toBe(true);
  });
});

describe('coletorRevogado', () => {
  it('422 = perfil revogado: apaga do aparelho', async () => {
    await entrar('1', { coletor });
    const p = AuthService.coletorRevogado();
    await responder('lancamentos', resposta('Acesso restrito ao coletor.', 422));
    expect(await p).toBe(true);
    expect(await getColetor()).toBeNull();
    expect(await getToken()).toBe(jwt('1'));
  });

  it.each([200, 429, 500, 503])('HTTP %s não revoga', async (status) => {
    await entrar('1', { coletor });
    const p = AuthService.coletorRevogado();
    await responder('lancamentos', resposta('x', status));
    expect(await p).toBe(false);
    expect(await getColetor()).toEqual(coletor);
  });

  it('sem rede não revoga', async () => {
    await entrar('1', { coletor });
    global.fetch = jest.fn(async () => { throw new Error('sem rede'); });
    expect(await AuthService.coletorRevogado()).toBe(false);
    expect(await getColetor()).toEqual(coletor);
  });

  it('resposta do operador anterior não revoga o atual', async () => {
    await entrar('1', { coletor });
    const p = AuthService.coletorRevogado();
    await tique();
    await sair();
    await entrar('2', { coletor });
    await responder('lancamentos', resposta('Acesso restrito ao coletor.', 422));
    expect(await p).toBe(false);
    expect(await getColetor()).toEqual(coletor);
  });
});

describe('limite do exp', () => {
  const AGORA = 1_800_000_000;
  const real = base;
  beforeEach(() => {
    base = AGORA;
    jest.spyOn(Date, 'now').mockReturnValue(AGORA * 1000);
  });
  afterEach(() => {
    base = real;
    (Date.now as jest.Mock).mockRestore();
  });
  const guardar = async (exp: number, refresh?: string) => {
    await SecureStore.setItemAsync('zooloo.auth.token', jwt('1', exp));
    if (refresh) await SecureStore.setItemAsync('zooloo.auth.refresh', refresh);
  };
  const semRede = () => (global.fetch = jest.fn(async () => { throw new Error('sem rede'); }));

  it.each([
    [86400, true],
    [31, true],
    [29, false],
    [-1, false],
  ])('offline com exp a %s s: autenticado = %s', async (exp, esperado) => {
    await guardar(exp, 'r1');
    semRede();
    expect(await AuthService.isAuthenticated()).toBe(esperado);
    // Falha de rede não apaga a sessão: com rede, o refresh ainda vale.
    expect(await getRefreshToken()).toBe('r1');
  });

  it.each([
    [59, 1],
    [61, 0],
  ])('apiCall com exp a %s s faz %s refresh', async (exp, vezes) => {
    await guardar(exp, 'r1');
    global.fetch = jest.fn(async () => resposta({ success: true, token: jwt('1'), refresh_token: 'r2' }));
    await apiCall({ class: 'X', method: 'y' });
    expect(chamadas('refreshToken')).toHaveLength(vezes);
  });

  it('refresh é rotativo: cada renovação usa o último refresh recebido', async () => {
    await guardar(-1, 'r1');
    let n = 1;
    global.fetch = jest.fn(async () => resposta({ success: true, token: jwt('1', -1), refresh_token: `r${++n}` }));
    await AuthService.refreshToken();
    await AuthService.refreshToken();
    expect(chamadas('refreshToken').map(([, i]) => JSON.parse(i.body).refresh_token)).toEqual(['r1', 'r2']);
    expect(await getRefreshToken()).toBe('r3');
  });

  it('abertura do app e chamada simultânea compartilham um só refresh', async () => {
    await guardar(-1, 'r1');
    global.fetch = jest.fn(async () => resposta({ success: true, token: jwt('1'), refresh_token: 'r2' }));
    await Promise.all([AuthService.isAuthenticated(), apiCall({ class: 'X', method: 'y' })]);
    expect(chamadas('refreshToken')).toHaveLength(1);
  });

  it('refresh recusado perto do exp não autentica com o token antigo', async () => {
    await guardar(45, 'r1');
    global.fetch = jest.fn(async (_u, init) =>
      JSON.parse(init.body).method === 'refreshToken' ? resposta('revogado', 401) : resposta({ success: true }));
    expect(await AuthService.isAuthenticated()).toBe(false);
  });
});
