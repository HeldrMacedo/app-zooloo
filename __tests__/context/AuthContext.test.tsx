// @ts-nocheck
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';

import { AuthProvider, useAuth } from '../../context/AuthContext';
import AuthService from '../../services/auth';

jest.mock('../../services/auth', () => ({
  __esModule: true,
  default: {
    isAuthenticated: jest.fn(),
    getStoredUser: jest.fn(),
    getStoredTerminal: jest.fn(),
    getStoredColetor: jest.fn(),
    getStoredPermissoes: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    aoEncerrarSessao: jest.fn(() => () => {}),
  },
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);

beforeEach(() => jest.clearAllMocks());

describe('AuthContext — coletor', () => {
  const coletor = { coletor_id: 4, nome: 'João', area_id: 1, outras_areas: 'N' };

  it('carrega o coletor guardado quando autenticado', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(true);
    (AuthService.getStoredUser as jest.Mock).mockResolvedValue({ id: '1' });
    (AuthService.getStoredTerminal as jest.Mock).mockResolvedValue(null);
    (AuthService.getStoredColetor as jest.Mock).mockResolvedValue(coletor);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.coletor).toEqual(coletor);
  });

  it('login traz o coletor da resposta; logout zera', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(false);
    (AuthService.login as jest.Mock).mockResolvedValue({ success: true, message: 'ok', user: { id: '1' }, coletor });
    (AuthService.logout as jest.Mock).mockResolvedValue(undefined);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.coletor).toBeNull();

    await act(async () => {
      await result.current.login({ login: 'c', password: 'x' });
    });
    expect(result.current.coletor).toEqual(coletor);

    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.coletor).toBeNull();
  });

  it('login sem coletor na resposta deixa coletor=null', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(false);
    (AuthService.login as jest.Mock).mockResolvedValue({ success: true, message: 'ok', user: { id: '1' } });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.login({ login: 'v', password: 'x' });
    });
    expect(result.current.coletor).toBeNull();
  });
});

describe('AuthContext — permissões', () => {
  const permissoes = { pode_cancelar: 'N', pode_reimprimir: 'S', pode_pagar: 'S' };

  it('carrega as permissões guardadas quando autenticado', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(true);
    (AuthService.getStoredPermissoes as jest.Mock).mockResolvedValue(permissoes);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.permissoes).toEqual(permissoes);
  });

  it('login traz as permissões da resposta; logout zera', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(false);
    (AuthService.login as jest.Mock).mockResolvedValue({ success: true, message: 'ok', user: { id: '1' }, permissoes });
    (AuthService.logout as jest.Mock).mockResolvedValue(undefined);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.permissoes).toBeNull();

    await act(async () => {
      await result.current.login({ login: 'v', password: 'x' });
    });
    expect(result.current.permissoes).toEqual(permissoes);

    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.permissoes).toBeNull();
  });
});

describe('AuthContext', () => {
  it('inicializa como não-autenticado após verificação', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(false);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('carrega user e terminal quando isAuthenticated=true', async () => {
    const u = { id: '1', login: 'admin', name: 'A', email: 'x', active: 'Y' };
    const t = { terminal_id: 3, serial: 'ABC' };
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(true);
    (AuthService.getStoredUser as jest.Mock).mockResolvedValue(u);
    (AuthService.getStoredTerminal as jest.Mock).mockResolvedValue(t);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(u);
    expect(result.current.terminal).toEqual(t);
  });

  it('login bem-sucedido atualiza estado com terminal', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(false);
    const u = { id: '1', login: 'admin', name: 'A', email: 'x', active: 'Y' };
    const term = { terminal_id: 12, serial: 'S1', tipo: 'APP', multi_usuario: 'N' };
    (AuthService.login as jest.Mock).mockResolvedValue({
      success: true,
      message: 'ok',
      user: u,
      terminal: term,
    });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.login({ login: 'admin', password: 'x' });
    });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(u);
    expect(result.current.terminal).toEqual(term);
  });

  it('login falho mantém deslogado e propaga erro', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(false);
    (AuthService.login as jest.Mock).mockRejectedValue(new Error('bad creds'));

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await expect(
      act(async () => {
        await result.current.login({ login: 'x', password: 'y' });
      }),
    ).rejects.toThrow('bad creds');
    expect(result.current.isAuthenticated).toBe(false);
  });

  it('logout limpa estado mesmo se serviço falhar', async () => {
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(true);
    (AuthService.getStoredUser as jest.Mock).mockResolvedValue({ id: '1', login: 'a', name: '', email: '', active: 'Y' });
    (AuthService.getStoredTerminal as jest.Mock).mockResolvedValue({ terminal_id: 1, serial: 'S' });
    (AuthService.logout as jest.Mock).mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.terminal).toBeNull();
  });

  it('useAuth lança fora do AuthProvider', () => {
    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
  });
});

describe('AuthContext — sessão que caiu', () => {
  it('refresh recusado desautentica: o carrinho reinicia e o login volta', async () => {
    let caiu = () => {};
    (AuthService.aoEncerrarSessao as jest.Mock).mockImplementation((fn) => {
      caiu = fn;
      return () => {};
    });
    (AuthService.isAuthenticated as jest.Mock).mockResolvedValue(true);
    (AuthService.getStoredUser as jest.Mock).mockResolvedValue({ id: '1' });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.user).toEqual({ id: '1' }));

    act(() => caiu());

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });
});
