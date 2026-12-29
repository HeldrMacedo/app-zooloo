// @ts-nocheck
import AsyncStorage from '@react-native-async-storage/async-storage';
import AuthService from '@/services/auth';
import { getDeviceSerial } from '@/services/deviceSerial';
import { carregarPreferenciaTema, salvarPreferenciaTema } from '@/services/preferenciaTema';
import {
  clearRefreshToken,
  clearColetor,
  clearPermissoes,
  clearTerminal,
  clearToken,
  clearUser,
  getRefreshToken,
  getColetor,
  getPermissoes,
  getTerminal,
  getToken,
  getUser,
  saveRefreshToken,
  saveColetor,
  savePermissoes,
  saveTerminal,
  saveToken,
} from '@/services/secureStorage';

jest.mock('@/services/deviceSerial', () => ({
  getDeviceSerial: jest.fn(async () => 'device-serial-mock'),
}));

function makeJwt(expSecondsFromNow: number, extra: Record<string, unknown> = {}): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expSecondsFromNow, ...extra }),
  ).toString('base64url');
  return `${header}.${payload}.sig`;
}

beforeEach(async () => {
  await clearToken();
  await clearRefreshToken();
  await clearUser();
  await clearTerminal();
  await clearColetor();
  await clearPermissoes();
  global.fetch = jest.fn();
  (getDeviceSerial as jest.Mock).mockResolvedValue('device-serial-mock');
});

describe('AuthService.login', () => {
  it('persiste token, refresh, user e terminal; envia serial no body', async () => {
    const accessTok = makeJwt(900);
    const refreshTok = makeJwt(2592000);
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        status: 'success',
        data: {
          success: true,
          message: 'ok',
          token: accessTok,
          refresh_token: refreshTok,
          user: { id: '1', login: 'admin', name: 'Admin', email: 'a@b.c', active: 'Y' },
          vendedor: { vendedor_id: 7, nome: 'V', area_id: 1, coletor_id: 1, comissao: 0, limite_venda: 0, tipo_limite: null, treinamento: 'N', ativo: 'S' },
          permissoes: null,
          terminal: { terminal_id: 12, serial: 'device-serial-mock', tipo: 'APP', multi_usuario: 'N' },
        },
      }),
    });

    const r = await AuthService.login({ login: 'admin', password: 'pass' });
    expect(r.success).toBe(true);
    expect(r.vendedor?.vendedor_id).toBe(7);
    // Identifica o dono da venda pendente, inclusive depois de reiniciar o app.
    expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBe('7');
    expect(await getToken()).toBe(accessTok);
    expect(await getRefreshToken()).toBe(refreshTok);
    expect((await getUser())?.login).toBe('admin');
    expect(await getTerminal()).toEqual({
      terminal_id: 12,
      serial: 'device-serial-mock',
      tipo: 'APP',
      multi_usuario: 'N',
    });

    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body.data.serial).toBe('device-serial-mock');
    expect(body.data.login).toBe('admin');
  });

  it('usa serial explícito das credentials quando informado', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        status: 'success',
        data: {
          success: true,
          message: 'ok',
          token: makeJwt(900),
          refresh_token: makeJwt(2592000),
          user: { id: '1', login: 'a', name: 'A', email: 'x', active: 'Y' },
          terminal: { terminal_id: 1, serial: 'CUSTOM-SERIAL' },
        },
      }),
    });
    await AuthService.login({ login: 'a', password: 'b', serial: 'CUSTOM-SERIAL' });
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body.data.serial).toBe('CUSTOM-SERIAL');
  });

  it('propaga mensagem de terminal não cadastrado', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        status: 'success',
        data: {
          success: false,
          message: 'Terminal não cadastrado. Informe o serial ao administrador.',
        },
      }),
    });
    await expect(AuthService.login({ login: 'x', password: 'y' })).rejects.toThrow(/não cadastrado/i);
    expect(await getToken()).toBeNull();
    expect(await getTerminal()).toBeNull();
  });

  it('lança erro com mensagem genérica em credenciais inválidas', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        status: 'success',
        data: { success: false, message: 'Não foi possível autenticar. Verifique suas credenciais.' },
      }),
    });
    await expect(AuthService.login({ login: 'x', password: 'y' })).rejects.toThrow(
      /autenticar/i,
    );
    expect(await getToken()).toBeNull();
  });

  it('propaga 429 do rate-limiter como erro', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 429,
      json: async () => ({ status: 'error', data: 'Muitas tentativas. Tente novamente em 15 minuto(s).' }),
    });
    await expect(AuthService.login({ login: 'x', password: 'y' })).rejects.toThrow(/Muitas tentativas/);
  });

  it('falha de rede vira mensagem amigável', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('network down'));
    await expect(AuthService.login({ login: 'x', password: 'y' })).rejects.toThrow();
  });
});

describe('AuthService.refreshToken', () => {
  it('rotaciona access e refresh em sucesso', async () => {
    await saveRefreshToken(makeJwt(2592000));
    const newAccess = makeJwt(900);
    const newRefresh = makeJwt(2592000);
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        status: 'success',
        data: { success: true, token: newAccess, refresh_token: newRefresh },
      }),
    });

    const out = await AuthService.refreshToken();
    expect(out).toBe(newAccess);
    expect(await getToken()).toBe(newAccess);
    expect(await getRefreshToken()).toBe(newRefresh);
  });

  it('limpa storage quando servidor rejeita refresh', async () => {
    await saveToken('stale');
    await saveRefreshToken(makeJwt(2592000));
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({
        status: 'success',
        data: { success: false, message: 'revogado' },
      }),
    });
    expect(await AuthService.refreshToken()).toBeNull();
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });

  it('retorna null quando não há refresh armazenado', async () => {
    expect(await AuthService.refreshToken()).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('AuthService.login — coletor', () => {
  const resposta = (extra: object) => ({
    status: 200,
    json: async () => ({
      status: 'success',
      data: {
        success: true,
        message: 'ok',
        token: makeJwt(900),
        refresh_token: makeJwt(2592000),
        user: { id: '5', login: 'col', name: 'Col', email: 'c@d.e', active: 'Y' },
        vendedor: null,
        terminal: { terminal_id: 1, serial: 'device-serial-mock', multi_usuario: 'S' },
        ...extra,
      },
    }),
  });

  it.each([
    ['com outras_areas (backend atual)', { coletor_id: 4, nome: 'João', area_id: 1, outras_areas: 'N' }],
    ['sem outras_areas (B08)', { coletor_id: 4, nome: 'João', area_id: 1 }],
  ])('persiste o perfil de coletor e o expõe em getStoredColetor: %s', async (_nome, coletor) => {
    (global.fetch as jest.Mock).mockResolvedValueOnce(resposta({ coletor }));
    await AuthService.login({ login: 'col', password: 'x' });
    expect(await getColetor()).toEqual(coletor);
    expect(await AuthService.getStoredColetor()).toEqual(coletor);
  });

  it('login de quem não é coletor apaga perfil de coletor de sessão anterior', async () => {
    await saveColetor({ coletor_id: 9, nome: 'Antigo', area_id: null, outras_areas: 'N' });
    (global.fetch as jest.Mock).mockResolvedValueOnce(resposta({ coletor: null }));
    await AuthService.login({ login: 'v', password: 'x' });
    expect(await getColetor()).toBeNull();
  });

  it('logout esquece o vendedor gravado', async () => {
    await AsyncStorage.setItem('zooloo.auth.vendedor', '7');
    await AuthService.logout();
    expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBeNull();
  });

  it('persiste as permissões do vendedor e as expõe em getStoredPermissoes', async () => {
    const permissoes = { pode_cancelar: 'N', pode_reimprimir: 'S', pode_pagar: 'N' };
    (global.fetch as jest.Mock).mockResolvedValueOnce(resposta({ permissoes }));
    await AuthService.login({ login: 'v', password: 'x' });
    expect(await AuthService.getStoredPermissoes()).toEqual(permissoes);
  });

  it('login sem permissões apaga as da sessão anterior', async () => {
    await savePermissoes({ pode_cancelar: 'N' });
    (global.fetch as jest.Mock).mockResolvedValueOnce(resposta({ permissoes: null }));
    await AuthService.login({ login: 'c', password: 'x' });
    expect(await getPermissoes()).toBeNull();
  });
});

describe('AuthService.logout', () => {
  it('não apaga o tema: a escolha é do aparelho', async () => {
    await salvarPreferenciaTema('escuro');
    await AuthService.logout();
    expect(await carregarPreferenciaTema()).toBe('escuro');
  });

  it('envia token+refresh ao servidor e limpa local incluindo terminal', async () => {
    await saveToken(makeJwt(900));
    await saveRefreshToken(makeJwt(2592000));
    await saveTerminal({ terminal_id: 9, serial: 'S' });
    await saveColetor({ coletor_id: 4, nome: 'J', area_id: null, outras_areas: 'N' });
    await savePermissoes({ pode_cancelar: 'N' });
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({ status: 'success', data: { success: true } }),
    });
    await AuthService.logout();
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body.method).toBe('logout');
    expect(body.token).toBeDefined();
    expect(body.refresh_token).toBeDefined();
    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
    expect(await getUser()).toBeNull();
    expect(await getTerminal()).toBeNull();
    expect(await getColetor()).toBeNull();
    expect(await getPermissoes()).toBeNull();
  });

  it('limpa local mesmo se servidor falhar', async () => {
    await saveToken(makeJwt(900));
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await AuthService.logout();
    expect(await getToken()).toBeNull();
  });

  it('não chama API quando não há tokens', async () => {
    await AuthService.logout();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('AuthService.isAuthenticated', () => {
  it('retorna false sem token', async () => {
    expect(await AuthService.isAuthenticated()).toBe(false);
  });

  it('valida token não-expirado contra servidor', async () => {
    await saveToken(makeJwt(900));
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({ status: 'success', data: { success: true } }),
    });
    expect(await AuthService.isAuthenticated()).toBe(true);
  });

  it('em token expirado tenta refresh; sem refresh retorna false', async () => {
    await saveToken(makeJwt(-10));
    expect(await AuthService.isAuthenticated()).toBe(false);
  });

  it('offline: confia no JWT local válido', async () => {
    await saveToken(makeJwt(900));
    (global.fetch as jest.Mock).mockRejectedValue(new Error('offline'));
    expect(await AuthService.isAuthenticated()).toBe(true);
  });
});

describe('AuthService.trocarSenha', () => {
  const ok = (data) => ({ status: 200, json: async () => ({ status: 'success', data }) });

  it('envia senha atual e nova com Bearer e grava o par novo devolvido', async () => {
    const antigo = makeJwt(900);
    await saveToken(antigo);
    await saveRefreshToken('refresh-antigo');
    const novoAccess = makeJwt(900, { jti: 'novo' });
    (global.fetch as jest.Mock).mockResolvedValueOnce(
      ok({ success: true, message: 'ok', token: novoAccess, refresh_token: 'refresh-novo' }),
    );

    await AuthService.trocarSenha('1234', '9876');

    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.Authorization).toBe(`Bearer ${antigo}`);
    expect(JSON.parse(init.body)).toEqual({
      class: 'ApplicationAuthenticationRestService',
      method: 'trocarSenha',
      senha_atual: '1234',
      nova_senha: '9876',
    });
    expect(await getToken()).toBe(novoAccess);
    expect(await getRefreshToken()).toBe('refresh-novo');
  });

  it('erro de validação (422) chega com a mensagem do backend e não mexe nos tokens', async () => {
    const antigo = makeJwt(900);
    await saveToken(antigo);
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 422,
      json: async () => ({ status: 'error', data: 'Senha atual incorreta.' }),
    });
    await expect(AuthService.trocarSenha('0000', '9876')).rejects.toThrow('Senha atual incorreta.');
    expect(await getToken()).toBe(antigo);
  });

  it('sem resposta do servidor avisa que a senha pode ter sido trocada', async () => {
    await saveToken(makeJwt(900));
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await expect(AuthService.trocarSenha('1234', '9876')).rejects.toThrow(
      'entre de novo usando a senha nova',
    );
  });

  it('resposta sem tokens é tratada como falha', async () => {
    await saveToken(makeJwt(900));
    (global.fetch as jest.Mock).mockResolvedValueOnce(ok({ success: true, message: 'ok' }));
    await expect(AuthService.trocarSenha('1234', '9876')).rejects.toThrow('ok');
  });
});

describe('AuthService.refreshToken — resposta atrasada', () => {
  const responder = (corpo: unknown) =>
    (global.fetch = jest.fn(async () => {
      // Enquanto o refresh de A estava em voo, B entrou.
      await saveToken('token-b');
      await saveRefreshToken('refresh-b');
      return { status: 200, json: async () => corpo };
    }) as jest.Mock);

  it.each([
    ['com tokens novos', { status: 'success', data: { success: true, token: 'token-a2', refresh_token: 'refresh-a2' } }],
    ['com recusa', { status: 'success', data: { success: false } }],
  ])('%s não grava nem apaga os tokens da sessão nova', async (_nome, corpo) => {
    await saveRefreshToken('refresh-a');
    responder(corpo);

    expect(await AuthService.refreshToken()).toBeNull();
    expect(await getToken()).toBe('token-b');
    expect(await getRefreshToken()).toBe('refresh-b');
  });
});

describe('AuthService — sessão que muda ou cai', () => {
  const envelope = (status: number, corpo: unknown) =>
    (global.fetch = jest.fn(async () => ({ status, json: async () => corpo })) as jest.Mock);

  beforeEach(async () => {
    await AsyncStorage.clear();
    await saveRefreshToken('refresh-a');
    await saveToken('token-a');
  });

  it.each([0, 503, 429])('refresh sem resposta definitiva (HTTP %s) não derruba a sessão', async (status) => {
    if (status === 0) global.fetch = jest.fn(async () => { throw new Error('sem rede'); }) as jest.Mock;
    else envelope(status, { status: 'error', data: 'x' });
    const caiu = jest.fn();
    const sair = AuthService.aoEncerrarSessao(caiu);

    expect(await AuthService.refreshToken()).toBeNull();

    expect(await getToken()).toBe('token-a');
    expect(caiu).not.toHaveBeenCalled();
    sair();
  });

  it('refresh recusado pelo servidor avisa que a sessão caiu', async () => {
    envelope(401, { status: 'error', data: 'revogado' });
    const caiu = jest.fn();
    const sair = AuthService.aoEncerrarSessao(caiu);

    await AuthService.refreshToken();

    expect(await getToken()).toBeNull();
    expect(caiu).toHaveBeenCalledTimes(1);
    sair();
  });

  it('troca de senha que responde depois do logout não grava os tokens', async () => {
    await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '1' }));
    global.fetch = jest.fn(async () => {
      await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '2' }));
      await saveToken('token-b');
      return {
        status: 200,
        json: async () => ({ status: 'success', data: { success: true, token: 'token-a2', refresh_token: 'refresh-a2' } }),
      };
    }) as jest.Mock;

    await AuthService.trocarSenha('1234', '9876');

    expect(await getToken()).toBe('token-b');
  });

  it('troca de senha que responde depois de a sessão cair não a reativa', async () => {
    await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '1' }));
    global.fetch = jest.fn(async () => {
      // Refresh recusado numa outra chamada: tokens apagados, usuário ainda salvo.
      await clearToken();
      await clearRefreshToken();
      return {
        status: 200,
        json: async () => ({ status: 'success', data: { success: true, token: 'token-a2', refresh_token: 'refresh-a2' } }),
      };
    }) as jest.Mock;

    await AuthService.trocarSenha('1234', '9876');

    expect(await getToken()).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });

  it('login interrompido não autentica nem deixa o perfil do operador anterior', async () => {
    await saveColetor({ coletor_id: 9, nome: 'A', area_id: null, outras_areas: 'N' });
    await savePermissoes({ pode_pagar: 'S' });
    envelope(200, { status: 'success', data: { success: true, token: 't', refresh_token: 'r', user: { id: '2' } } });
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('app fechado'));

    await expect(AuthService.login({ login: 'b', password: 'x' })).rejects.toThrow();

    expect(await getToken()).toBeNull();
    expect(await getColetor()).toBeNull();
    expect(await getPermissoes()).toBeNull();
  });

  it('login interrompido não mistura o operador novo com credenciais do anterior', async () => {
    await AsyncStorage.setItem('zooloo.auth.vendedor', '99');
    await AsyncStorage.setItem('zooloo.auth.user', JSON.stringify({ id: '1' }));
    envelope(200, { status: 'success', data: { success: true, token: 't', user: { id: '2' }, vendedor: { vendedor_id: 5 } } });
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('app fechado'));

    await expect(AuthService.login({ login: 'b', password: 'x' })).rejects.toThrow();

    expect(await AsyncStorage.getItem('zooloo.auth.vendedor')).toBeNull();
    expect(await AsyncStorage.getItem('zooloo.auth.user')).toBeNull();
    expect(await getRefreshToken()).toBeNull();
  });
});
