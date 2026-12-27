// @ts-nocheck
import { act } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import RootLayout from '../../app/_layout';
import { sanitizarEvento } from '@/services/relatorioFalhas';

// Navegação de verdade (o setup global troca o expo-router por um dublê).
jest.unmock('expo-router');
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let mockAuth = { user: { id: '1' }, isAuthenticated: true, isLoading: false };
const mockOuvintes = new Set();
const mudarSessao = (nova) =>
  act(() => {
    mockAuth = { ...mockAuth, ...nova };
    mockOuvintes.forEach((f) => f());
  });
jest.mock('@/context/AuthContext', () => {
  const React = require('react');
  return {
    AuthProvider: ({ children }) => children,
    useAuth: () => {
      const [, forcar] = React.useReducer((n) => n + 1, 0);
      React.useEffect(() => {
        mockOuvintes.add(forcar);
        return () => mockOuvintes.delete(forcar);
      }, []);
      return mockAuth;
    },
  };
});
jest.mock('@/context/AppVersaoContext', () => ({ AppVersaoProvider: ({ children }) => children }));
jest.mock('@/hooks/use-system-bars', () => ({ useSystemBars: () => {} }));

const tela = (nome) => () => <Text>{nome}</Text>;
const pilha = () => {
  const { Stack } = require('expo-router');
  return <Stack />;
};

const ROTAS = {
  _layout: RootLayout,
  '(tabs)/_layout': pilha,
  '(tabs)/index': tela('home'),
  'bilhete/_layout': pilha,
  'bilhete/[id]': tela('detalhe de A'),
  'aposta/preview': tela('carrinho'),
  'coleta/index': tela('coleta'),
  'relatorios/caixa': tela('caixa'),
  'conta/perfil': tela('perfil'),
  'aposta/_layout': pilha,
  'coleta/_layout': pilha,
  'relatorios/_layout': pilha,
  'conta/_layout': pilha,
  login: tela('login'),
  terminal: tela('terminal'),
  atualizar: tela('atualizar'),
};

/** Abre o app frio num link: a sessão só é conhecida depois da primeira tela, como no aparelho. */
const abrirLink = (url, logado) => {
  mockAuth = { user: null, isAuthenticated: false, isLoading: true };
  renderRouter(ROTAS, { initialUrl: url });
  mudarSessao({ user: logado ? { id: '1' } : null, isAuthenticated: logado, isLoading: false });
};

describe('RootLayout — navegação', () => {
  it('sessão que cai numa tela interna não deixa telas do operador anterior no histórico', () => {
    renderRouter(ROTAS, { initialUrl: '/' });
    act(() => router.push('/bilhete/10'));
    expect(screen.getByText('detalhe de A')).toBeTruthy();

    mudarSessao({ user: null, isAuthenticated: false });
    expect(screen.getByText('login')).toBeTruthy();
    expect(router.canGoBack()).toBe(false);

    mudarSessao({ user: { id: '2' }, isAuthenticated: true });
    expect(screen.getByText('home')).toBeTruthy();
    expect(router.canGoBack()).toBe(false);
  });

  // ADR-005: o esquema `appzooloo://` abre qualquer rota; quem decide é a sessão.
  it.each(['/bilhete/10', '/conta/perfil', '/aposta/preview'])(
    'deep link %s sem sessão cai no login e, depois de entrar, na Home',
    (url) => {
      abrirLink(url, false);
      expect(screen.getByText('login')).toBeTruthy();

      mudarSessao({ user: { id: '1' }, isAuthenticated: true });
      expect(screen.getByText('home')).toBeTruthy();
    },
  );

  it.each([
    ['/bilhete/10', 'detalhe de A'],
    ['/login', 'home'],
    ['/terminal', 'home'],
  ])('deep link %s com sessão abre "%s"', (url, esperado) => {
    abrirLink(url, true);
    expect(screen.getByText(esperado)).toBeTruthy();
  });

  it.each([true, false])('/atualizar abre com sessão %s', (logado) => {
    abrirLink('/atualizar', logado);
    expect(screen.getByText('atualizar')).toBeTruthy();
  });
});

it('o relatório de falhas leva o terminal da sessão e o esquece ao sair', () => {
  mockAuth = { user: { id: '1' }, terminal: { terminal_id: 9, serial: 'X' }, isAuthenticated: true, isLoading: false };
  renderRouter(ROTAS, { initialUrl: '/' });
  expect(sanitizarEvento({}).tags).toEqual({ terminal_id: '9' });
  mudarSessao({ user: null, terminal: null, isAuthenticated: false });
  expect(sanitizarEvento({}).tags).toEqual({});
});
