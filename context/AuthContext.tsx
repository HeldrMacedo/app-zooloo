import type { PermissoesPayload, StoredTerminal, User } from '@/services/auth';
import type { ColetorPayload } from '@/types/coleta';
import AuthService from '@/services/auth';
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  terminal: StoredTerminal | null;
  /** Perfil de coletor/gerente; `null` = só vendedor. Controla o menu Coleta. */
  coletor: ColetorPayload | null;
  /** Permissões do login; `null` = desconhecidas (sessão antiga): mostrar as ações, o backend recusa. */
  permissoes: PermissoesPayload | null;
  isLoading: boolean;
  login: (credentials: { login: string; password: string; serial?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [terminal, setTerminal] = useState<StoredTerminal | null>(null);
  const [coletor, setColetor] = useState<ColetorPayload | null>(null);
  const [permissoes, setPermissoes] = useState<PermissoesPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Refresh recusado: sem isto a tela seguiria "logada", com o carrinho da sessão que caiu.
  useEffect(
    () =>
      AuthService.aoEncerrarSessao(() => {
        setIsAuthenticated(false);
        setUser(null);
        setTerminal(null);
        setColetor(null);
        setPermissoes(null);
      }),
    [],
  );

  const checkAuthStatus = useCallback(async () => {
    try {
      setIsLoading(true);
      const authenticated = await AuthService.isAuthenticated();
      setIsAuthenticated(authenticated);
      if (authenticated) {
        setUser(await AuthService.getStoredUser());
        setTerminal(await AuthService.getStoredTerminal());
        setColetor(await AuthService.getStoredColetor());
        setPermissoes(await AuthService.getStoredPermissoes());
      } else {
        setUser(null);
        setTerminal(null);
        setColetor(null);
        setPermissoes(null);
      }
    } catch {
      setIsAuthenticated(false);
      setUser(null);
      setTerminal(null);
      setColetor(null);
      setPermissoes(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const login = useCallback(async (credentials: { login: string; password: string; serial?: string }) => {
    try {
      const response = await AuthService.login(credentials);
      if (!response.success || !response.user) {
        throw new Error(response.message || 'Credenciais inválidas');
      }
      setIsAuthenticated(true);
      setUser(response.user);
      setTerminal(
        response.terminal
          ? {
              terminal_id: response.terminal.terminal_id,
              serial: response.terminal.serial,
              tipo: response.terminal.tipo,
              multi_usuario: response.terminal.multi_usuario,
            }
          : null,
      );
      // Mesma condição de AuthService.login ao gravar no storage: sessão e reinício do app concordam.
      setColetor(response.coletor?.coletor_id ? response.coletor : null);
      setPermissoes(response.permissoes ?? null);
    } catch (error) {
      setIsAuthenticated(false);
      setUser(null);
      setTerminal(null);
      setColetor(null);
      setPermissoes(null);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await AuthService.logout();
    } catch {
      // logout nunca deve lançar para a UI — estado local é limpo de qualquer forma
    } finally {
      setIsAuthenticated(false);
      setUser(null);
      setTerminal(null);
      setColetor(null);
      setPermissoes(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        terminal,
        coletor,
        permissoes,
        isLoading,
        login,
        logout,
        refreshAuth: checkAuthStatus,
      }}
    >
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
