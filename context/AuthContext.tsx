import type { PermissoesPayload, StoredTerminal, User } from '@/services/auth';
import type { ColetorPayload } from '@/types/coleta';
import AuthService from '@/services/auth';
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

interface Sessao {
  isAuthenticated: boolean;
  user: User | null;
  terminal: StoredTerminal | null;
  /** Perfil de coletor/gerente; `null` = só vendedor. Controla o menu Coleta. */
  coletor: ColetorPayload | null;
  /** Permissões do login; `null` = desconhecidas (sessão antiga): mostrar as ações, o backend recusa. */
  permissoes: PermissoesPayload | null;
}

interface AuthContextType extends Sessao {
  isLoading: boolean;
  login: (credentials: { login: string; password: string; serial?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const SEM_SESSAO: Sessao = {
  isAuthenticated: false,
  user: null,
  terminal: null,
  coletor: null,
  permissoes: null,
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Um estado só: perfil e permissões nunca aparecem separados da sessão a que pertencem.
  const [sessao, setSessao] = useState<Sessao>(SEM_SESSAO);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  // Cada login, logout, leitura ou queda abre uma vez; resposta de vez anterior não publica nada.
  const vez = useRef(0);

  // Refresh recusado: sem isto a tela seguiria "logada", com o carrinho da sessão que caiu.
  useEffect(
    () =>
      AuthService.aoEncerrarSessao(() => {
        vez.current++;
        setSessao(SEM_SESSAO);
      }),
    [],
  );

  const conferirColetor = useCallback(async () => {
    const minha = vez.current;
    if ((await AuthService.coletorRevogado()) && minha === vez.current) {
      setSessao((s) => ({ ...s, coletor: null }));
    }
  }, []);

  const checkAuthStatus = useCallback(async () => {
    const minha = ++vez.current;
    let lida = SEM_SESSAO;
    try {
      setIsLoading(true);
      if (await AuthService.isAuthenticated()) {
        const [user, terminal, coletor, permissoes] = await Promise.all([
          AuthService.getStoredUser(),
          AuthService.getStoredTerminal(),
          AuthService.getStoredColetor(),
          AuthService.getStoredPermissoes(),
        ]);
        // Token sem usuário é resto de uma exclusão que falhou, não uma sessão.
        if (user) lida = { isAuthenticated: true, user, terminal, coletor, permissoes };
      }
    } catch {
      // Sem conseguir ler a sessão, segue deslogado.
    }
    if (minha === vez.current) {
      setSessao(lida);
      if (lida.coletor) conferirColetor();
    }
    setIsLoading(false);
  }, [conferirColetor]);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  // Perfil revogado com o app aberto: confere ao voltar para o app.
  const ehColetor = sessao.coletor != null;
  useEffect(() => {
    if (!ehColetor) return;
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') conferirColetor();
    });
    return () => sub.remove();
  }, [ehColetor, conferirColetor]);

  const login = useCallback(async (credentials: { login: string; password: string; serial?: string }) => {
    const minha = ++vez.current;
    try {
      const response = await AuthService.login(credentials);
      if (!response.success || !response.user) {
        throw new Error(response.message || 'Credenciais inválidas');
      }
      if (minha !== vez.current) return;
      setSessao({
        isAuthenticated: true,
        user: response.user,
        terminal: response.terminal
          ? {
              terminal_id: response.terminal.terminal_id,
              serial: response.terminal.serial,
              tipo: response.terminal.tipo,
              multi_usuario: response.terminal.multi_usuario,
            }
          : null,
        // Mesma condição de AuthService.login ao gravar no storage: sessão e reinício do app concordam.
        coletor: response.coletor?.coletor_id ? response.coletor : null,
        permissoes: response.permissoes ?? null,
      });
    } catch (error) {
      if (minha === vez.current) setSessao(SEM_SESSAO);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    vez.current++;
    setSessao(SEM_SESSAO);
    try {
      await AuthService.logout();
    } catch {
      // logout nunca deve lançar para a UI — o estado em memória já foi limpo
    }
  }, []);

  return (
    <AuthContext.Provider value={{ ...sessao, isLoading, login, logout, refreshAuth: checkAuthStatus }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};
