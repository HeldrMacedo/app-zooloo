// @ts-nocheck
import { act, render } from '@testing-library/react-native';
import React from 'react';
import { SplashScreen } from 'expo-router';
import RootLayout from '@/app/_layout';

const mockAuth = { user: { id: '1' }, isAuthenticated: true, isLoading: false };
jest.mock('@/context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => mockAuth,
}));
jest.mock('@/context/AppVersaoContext', () => ({ AppVersaoProvider: ({ children }) => children }));
jest.mock('@/hooks/use-system-bars', () => ({ useSystemBars: () => {} }));

// A preferência de tema demora a ler e falha ao aplicar: o pior caso da abertura.
const mockOrdem: string[] = [];
let mockLiberarLeitura;
jest.mock('@/services/preferenciaTema', () => ({
  carregarPreferenciaTema: () => new Promise((resolve) => (mockLiberarLeitura = resolve)),
  aplicarPreferenciaTema: (preferencia) => {
    mockOrdem.push(preferencia);
    throw new Error('sem módulo nativo');
  },
}));

// Stack de mentira: lista as rotas que existem para a sessão atual.
jest.mock('expo-router', () => {
  const React = require('react');
  const { Text } = require('react-native');
  const Stack = ({ children }) => children;
  Stack.Screen = ({ name }) => React.createElement(Text, null, `rota:${name}`);
  Stack.Protected = ({ guard, children }) => (guard ? children : null);
  return {
    Stack,
    router: { replace: jest.fn() },
    useSegments: () => [],
    SplashScreen: { preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() },
  };
});

const mockSessoes: unknown[] = [];
jest.mock('@/context/CarrinhoContext', () => ({
  CarrinhoProvider: ({ children, sessao }) => {
    mockSessoes.push(sessao);
    return children;
  },
}));

describe('RootLayout', () => {
  it('o splash só sai depois de aplicar o tema, e falha no tema não prende a abertura', async () => {
    SplashScreen.hideAsync.mockImplementation(() => mockOrdem.push('splash'));
    render(<RootLayout />);
    await act(async () => {});
    expect(mockOrdem).toEqual([]);

    await act(async () => mockLiberarLeitura('escuro'));
    expect(mockOrdem).toEqual(['escuro', 'splash']);
  });

  it('o carrinho segue a identidade e as telas do operador saem do histórico quando a sessão cai', () => {
    const tela = render(<RootLayout />);
    expect(mockSessoes.at(-1)).toBe('1');
    expect(tela.queryByText('rota:bilhete')).toBeTruthy();
    expect(tela.queryByText('rota:login')).toBeNull();

    mockAuth.user = null;
    mockAuth.isAuthenticated = false;
    tela.rerender(<RootLayout />);

    expect(mockSessoes.at(-1)).toBeNull();
    for (const rota of ['(tabs)', 'aposta', 'bilhete', 'coleta', 'relatorios', 'conta']) {
      expect(tela.queryByText(`rota:${rota}`)).toBeNull();
    }
    expect(tela.queryByText('rota:login')).toBeTruthy();
    expect(tela.queryByText('rota:terminal')).toBeTruthy();
    expect(tela.queryByText('rota:atualizar')).toBeTruthy();
  });
});
