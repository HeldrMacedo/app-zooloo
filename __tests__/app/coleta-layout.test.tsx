// @ts-nocheck
import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import ColetaLayout from '../../app/coleta/_layout';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('expo-router', () => {
  const React = require('react');
  const { Text } = require('react-native');
  const Stack = ({ children }) => React.createElement(React.Fragment, null, React.createElement(Text, null, 'pilha-coleta'), children);
  Stack.Screen = () => null;
  return { Stack, Redirect: ({ href }) => React.createElement(Text, null, `redirect:${href}`) };
});

describe('ColetaLayout (guarda do perfil)', () => {
  it('quem não é coletor é redirecionado (deep link / router.push)', () => {
    useAuth.mockReturnValue({ coletor: null, isLoading: false });
    const { getByText, queryByText } = render(<ColetaLayout />);
    expect(getByText('redirect:/(tabs)')).toBeTruthy();
    expect(queryByText('pilha-coleta')).toBeNull();
  });

  it.each([
    ['com outras_areas', { coletor_id: 1, nome: 'João', area_id: 1, outras_areas: 'N' }],
    ['sem outras_areas (B08)', { coletor_id: 1, nome: 'João', area_id: 1 }],
  ])('coletor entra nas telas: %s', (_nome, coletor) => {
    useAuth.mockReturnValue({ coletor, isLoading: false });
    const { getByText, queryByText } = render(<ColetaLayout />);
    expect(getByText('pilha-coleta')).toBeTruthy();
    expect(queryByText(/redirect:/)).toBeNull();
  });

  it('enquanto a sessão carrega, não decide (nem redireciona)', () => {
    useAuth.mockReturnValue({ coletor: null, isLoading: true });
    const { toJSON } = render(<ColetaLayout />);
    expect(toJSON()).toBeNull();
  });
});
