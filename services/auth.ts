import type { ColetorPayload } from '@/types/coleta';
import {
  ApiError,
  apiCall,
  decodeJwt,
  isTokenExpiringSoon,
  performRefresh,
  podeTerSidoGravado,
  semRenovar,
  setRefreshHandler,
} from './apiClient';
import { getDeviceSerial } from './deviceSerial';
import {
  apagarSessao,
  clearColetor,
  geracaoDaSessao,
  getColetor,
  getPermissoes,
  getRefreshToken,
  getTerminal,
  getToken,
  getUser,
  lerToken,
  naFila,
  novaGeracao,
  saveColetor,
  savePermissoes,
  saveRefreshToken,
  saveTerminal,
  saveToken,
  saveUser,
  saveVendedorId,
  type StoredTerminal,
} from './secureStorage';

export interface LoginCredentials {
  login: string;
  password: string;
  /** Serial do dispositivo; se omitido, resolve via getDeviceSerial(). */
  serial?: string;
}

export type { StoredTerminal };

export interface User {
  id: string;
  login: string;
  name: string;
  email: string;
  active: string;
}

export interface VendedorPayload {
  vendedor_id: number;
  area_id: number | null;
  coletor_id: number | null;
  nome: string;
  comissao: number | null;
  limite_venda: number;
  tipo_limite: string | null;
  treinamento: string;
  ativo: string;
}

export interface PermissoesPayload {
  exibe_comissao: string;
  exibe_premiacao: string;
  pode_cancelar: string;
  pode_cancelar_qtde: number;
  pode_cancelar_tempo: string | null;
  pode_reimprimir: string;
  pode_reimprimir_qtde: number;
  pode_reimprimir_tempo: string | null;
  pode_reimprimir_outro: string;
  pode_reimprimir_sort_pago: string;
  pode_reimprimir_sort_naopg: string;
  pode_reimprimir_sort_pago_outro: string;
  pode_reimprimir_sort_naopg_outro: string;
  pode_pagar: string;
  pode_pagar_outro: string;
}

export interface TerminalPayload {
  terminal_id: number;
  serial: string;
  tipo?: string;
  multi_usuario?: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  user?: User;
  token?: string;
  expires_at?: string;
  refresh_token?: string;
  refresh_expires_at?: string;
  vendedor?: VendedorPayload | null;
  permissoes?: PermissoesPayload | null;
  terminal?: TerminalPayload | null;
  /** Perfil de coletor/gerente; `null` = usuário comum. Habilita o módulo Coleta. */
  coletor?: ColetorPayload | null;
  warning?: string;
}

function isJwtExpired(token: string, skewSeconds = 30): boolean {
  const p = decodeJwt(token);
  if (!p) return true;
  const exp = (p.exp ?? p.expires) as number | undefined;
  if (!exp) return true;
  return exp - skewSeconds < Math.floor(Date.now() / 1000);
}

/**
 * O refresh vai antes: se o app fechar entre as duas gravações, o par que sobra (access anterior e
 * refresh novo) ainda se renova; o contrário reapresentaria um refresh já usado.
 */
async function gravarPar(access: string, refresh?: string): Promise<void> {
  if (refresh) await saveRefreshToken(refresh);
  await saveToken(access);
}

class AuthService {
  private ouvintes = new Set<() => void>();
  /** Último refresh apresentado ao servidor: pode já ter sido trocado, mesmo sem resposta. */
  private refreshEnviado: string | null = null;

  /** Avisa quando o servidor encerra a sessão (refresh recusado). Devolve como parar de ouvir. */
  aoEncerrarSessao(ouvinte: () => void): () => void {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  }

  /** Encerra a sessão local e avisa. Só dentro da fila. */
  private async encerrar(): Promise<void> {
    novaGeracao();
    this.ouvintes.forEach((ouvinte) => ouvinte());
    await apagarSessao().catch(() => {});
  }

  private rotacionar(refresh: string): Promise<LoginResponse> {
    this.refreshEnviado = refresh;
    return apiCall<LoginResponse>(
      {
        class: 'ApplicationAuthenticationRestService',
        method: 'refreshToken',
        refresh_token: refresh,
      },
      { skipAuth: true, skipRetry: true },
    );
  }

  /**
   * Revoga um par no servidor; nunca lança nem mexe no aparelho. O `rest.php` exige access válido: se ele
   * foi recusado, troca o par e revoga o novo, menos quando o refresh já foi apresentado (o reuso
   * derrubaria todos os aparelhos do usuário).
   */
  private async revogarNoServidor(access?: string | null, refresh?: string | null): Promise<void> {
    const enviar = (token: string, refresh_token?: string | null) =>
      apiCall<unknown>(
        {
          class: 'ApplicationAuthenticationRestService',
          method: 'logout',
          token,
          refresh_token: refresh_token ?? undefined,
        },
        { skipAuth: true, skipRetry: true, bearer: token },
      );
    try {
      if (access) {
        try {
          await enviar(access, refresh);
          return;
        } catch (e) {
          if (!(e instanceof ApiError && e.httpStatus === 401)) return;
        }
      }
      if (!refresh || refresh === this.refreshEnviado) return;
      const novo = await this.rotacionar(refresh);
      if (novo?.success && novo.token) await enviar(novo.token, novo.refresh_token);
    } catch {
      // Servidor inacessível: os tokens valem até expirar.
    }
  }

  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    // Conta a partir do pedido: com dois logins em voo vale o último, como no AuthContext.
    const minha = novaGeracao();
    const serial =
      (credentials.serial && credentials.serial.trim()) || (await getDeviceSerial());

    let payload: LoginResponse;
    try {
      payload = await apiCall<LoginResponse>(
        {
          class: 'ApplicationAuthenticationRestService',
          method: 'login',
          data: {
            login: credentials.login,
            password: credentials.password,
            serial,
          },
        },
        { skipAuth: true },
      );
    } catch (e) {
      if (e instanceof ApiError) throw new Error(e.message);
      throw new Error('Erro inesperado ao autenticar.');
    }

    if (!payload?.success) {
      throw new Error(
        payload?.message || 'Não foi possível autenticar. Verifique suas credenciais.',
      );
    }

    const conferir = () => {
      if (minha !== geracaoDaSessao()) throw new Error('A sessão mudou durante o login. Entre de novo.');
    };
    await naFila(async () => {
      conferir();
      try {
        // Apaga a sessão anterior antes de gravar, e o access token vai por último: login interrompido
        // não autentica nem mistura dois operadores.
        await apagarSessao();
        if (payload.user) await saveUser(payload.user);
        if (payload.vendedor?.vendedor_id) await saveVendedorId(payload.vendedor.vendedor_id);
        if (payload.terminal?.terminal_id) {
          await saveTerminal({
            terminal_id: payload.terminal.terminal_id,
            serial: payload.terminal.serial,
            tipo: payload.terminal.tipo,
            multi_usuario: payload.terminal.multi_usuario,
          });
        }
        if (payload.coletor?.coletor_id) await saveColetor(payload.coletor);
        if (payload.permissoes) await savePermissoes(payload.permissoes);
        if (payload.token) await gravarPar(payload.token, payload.refresh_token);
        conferir(); // ultrapassado durante a gravação: o catch apaga o que ficou
      } catch (e) {
        await apagarSessao().catch(() => {});
        throw e;
      }
    }).catch((e) => {
      this.revogarNoServidor(payload.token, payload.refresh_token);
      throw e;
    });
    return payload;
  }

  async validateToken(token: string): Promise<boolean> {
    if (isJwtExpired(token)) return false;
    try {
      const data = await apiCall<{ success?: boolean }>(
        {
          class: 'ApplicationAuthenticationRestService',
          method: 'validateToken',
          token,
        },
        { skipAuth: true, bearer: token },
      );
      return Boolean(data?.success);
    } catch (e) {
      if (e instanceof ApiError && e.httpStatus === 401) return false;
      // Sem rede: confia no JWT local (importante para maquinetas offline).
      return !isJwtExpired(token);
    }
  }

  /** Uma rotação. Quem precisa renovar usa `performRefresh`, que junta os pedidos simultâneos. */
  async refreshToken(): Promise<string | null> {
    const geracao = geracaoDaSessao();
    // Na fila: lido no meio de uma gravação, seria um refresh já trocado, e o reuso derruba tudo.
    const refresh = await naFila(getRefreshToken);
    if (!refresh || geracao !== geracaoDaSessao()) return null;
    let data: LoginResponse | null = null;
    try {
      data = await this.rotacionar(refresh);
    } catch (e) {
      // Sem resposta definitiva (rede, 5xx, excesso de tentativas) o refresh continua valendo.
      if (podeTerSidoGravado(e) || (e as ApiError).httpStatus === 429) return null;
    }
    const token = await naFila(async () => {
      try {
        // Saiu ou entrou outro operador enquanto esperava: a resposta não é mais desta sessão.
        if ((await getRefreshToken()) !== refresh || geracao !== geracaoDaSessao()) return null;
        if (data?.success && data.token) {
          await gravarPar(data.token, data.refresh_token);
          return geracao === geracaoDaSessao() ? data.token : null;
        }
      } catch {
        // O servidor já trocou o par: o que ficou no aparelho não serve mais.
      }
      if (geracao === geracaoDaSessao()) await this.encerrar();
      return null;
    });
    // Par novo que não ficou no aparelho: sem isto valeria no servidor até expirar.
    if (!token && data?.success) this.revogarNoServidor(data.token, data.refresh_token);
    return token;
  }

  /**
   * Pergunta ao servidor se o operador deixou de ser coletor e, nesse caso, apaga o perfil salvo.
   * `ColetaRestService` responde 422 a quem não é coletor ativo; sem os parâmetros de filtro não há
   * outro 422. Qualquer outra falha (rede, 5xx, 429) não decide nada: `false`.
   */
  async coletorRevogado(): Promise<boolean> {
    const geracao = geracaoDaSessao();
    try {
      await apiCall<unknown>({ class: 'ColetaRestService', method: 'lancamentos' });
      return false;
    } catch (e) {
      if (!(e instanceof ApiError && e.httpStatus === 422)) return false;
    }
    return naFila(async () => {
      if (geracao !== geracaoDaSessao()) return false;
      await clearColetor().catch(() => {});
      return true;
    });
  }

  /**
   * Troca a senha do usuário logado. O backend valida tudo (senha atual, regra da nova), revoga
   * todas as sessões e devolve um par novo para este aparelho, que fica salvo aqui.
   * Erro de validação chega com a mensagem do backend (422).
   */
  async trocarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
    const geracao = geracaoDaSessao();
    const usuario = (await getUser<User>())?.id;
    const trocar = () =>
      semRenovar(async () => {
        // Entrou outro operador enquanto esperava: as senhas iriam com as credenciais dele.
        if (geracao !== geracaoDaSessao()) throw new Error('A sessão mudou. Entre de novo.');
        await this.enviarTrocaDeSenha(usuario, senhaAtual, novaSenha);
      });
    try {
      await trocar();
    } catch (e) {
      // 401 = access vencido, a troca não foi feita: renova e tenta uma vez.
      const renovar = e instanceof ApiError && e.httpStatus === 401 && geracao === geracaoDaSessao();
      if (!renovar || !(await performRefresh())) throw e;
      await trocar();
    }
  }

  private async enviarTrocaDeSenha(
    usuario: string | undefined,
    senhaAtual: string,
    novaSenha: string,
  ): Promise<void> {
    const geracao = geracaoDaSessao();
    let data: LoginResponse;
    try {
      data = await apiCall<LoginResponse>(
        {
          class: 'ApplicationAuthenticationRestService',
          method: 'trocarSenha',
          senha_atual: senhaAtual,
          nova_senha: novaSenha,
        },
        { skipRetry: true },
      );
    } catch (e) {
      if (e instanceof ApiError && e.httpStatus === 0) {
        // Sem resposta: a troca pode ter sido gravada (e as sessões revogadas) mesmo assim.
        throw new Error(
          `${e.message} Se a senha tiver sido trocada, entre de novo usando a senha nova.`,
        );
      }
      if (e instanceof Error) throw e;
      throw new Error('Não foi possível trocar a senha.');
    }
    if (!data?.success || !data.token || !data.refresh_token) {
      throw new Error(data?.message || 'Não foi possível trocar a senha.');
    }
    // Saiu, a sessão caiu ou entrou outro operador enquanto esperava: os tokens não são da atual.
    const { token, refresh_token } = data;
    if (geracao !== geracaoDaSessao()) {
      this.revogarNoServidor(token, refresh_token);
      return;
    }
    const minha = novaGeracao();
    let gravado = false;
    await naFila(async () => {
      try {
        if (!(await getRefreshToken()) || (await getUser<User>())?.id !== usuario) return;
        if (minha !== geracaoDaSessao()) return;
        await gravarPar(token, refresh_token);
        gravado = true;
      } catch {
        if (minha === geracaoDaSessao()) await this.encerrar();
        throw new Error('A senha foi trocada, mas a sessão não foi salva. Entre com a senha nova.');
      }
    }).finally(() => {
      if (!gravado) this.revogarNoServidor(token, refresh_token);
    });
  }

  /** Apaga o aparelho primeiro; a revogação no servidor não segura a saída nem a desfaz. */
  async logout(): Promise<void> {
    novaGeracao();
    let token: string | null = null;
    let refresh: string | null = null;
    try {
      await naFila(async () => {
        token = await lerToken().catch(() => null);
        refresh = await getRefreshToken().catch(() => null);
        await apagarSessao();
      });
    } finally {
      await this.revogarNoServidor(token, refresh);
    }
  }

  async getStoredToken(): Promise<string | null> {
    return getToken();
  }

  async getStoredUser(): Promise<User | null> {
    return getUser<User>();
  }

  async getStoredTerminal(): Promise<StoredTerminal | null> {
    return getTerminal();
  }

  async getStoredColetor(): Promise<ColetorPayload | null> {
    return getColetor();
  }

  async getStoredPermissoes(): Promise<PermissoesPayload | null> {
    return getPermissoes();
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await getToken();
    if (!token) return false;
    if (isJwtExpired(token)) {
      return (await performRefresh()) !== null;
    }
    if (isTokenExpiringSoon(token)) {
      await performRefresh();
    }
    const atual = await getToken();
    if (!atual) return false;
    // Recusado pelo servidor (revogado): só o refresh ainda pode manter a sessão.
    return (await this.validateToken(atual)) || (await performRefresh()) !== null;
  }
}

const authService = new AuthService();

// Quebra a dependência circular: apiClient chama refresh sem importar auth.ts.
setRefreshHandler(() => authService.refreshToken());

export default authService;
