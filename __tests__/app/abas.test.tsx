// @ts-nocheck
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import TabLayout from '@/app/(tabs)/_layout';
import { coresClaras, coresEscuras } from '@/assets/styles/cores';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Navegação de verdade (o setup global troca o expo-router por um dublê).
jest.unmock('expo-router');
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn() }));
let mockColetor = null;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ coletor: mockColetor }) }));

const tela = (nome) => () => <Text>{nome}</Text>;
const abrir = (esquema = 'light') => {
  useColorScheme.mockReturnValue(esquema);
  renderRouter(
    {
      '(tabs)/_layout': TabLayout,
      '(tabs)/index': tela('tela home'),
      '(tabs)/bilhetes': tela('tela bilhetes'),
      '(tabs)/configuracoes': tela('tela ajustes'),
      '(tabs)/menu': tela('tela menu'),
    },
    { initialUrl: '/' },
  );
};

describe('Barra de abas', () => {
  it.each([
    ['light', coresClaras],
    ['dark', coresEscuras],
  ])('no tema %s a aba ativa é uma pílula com texto de 14 px', (esquema, cores) => {
    abrir(esquema);
    const estilo = (nome) => StyleSheet.flatten(screen.getByText(nome).props.style);
    expect(estilo('Home')).toMatchObject({ fontSize: 14, color: cores.abaAtivaTexto });
    expect(estilo('Bilhetes')).toMatchObject({ fontSize: 14, color: cores.textoApoio });
    // O Jest simula iOS, onde a biblioteca dá à aba o papel de botão.
    const ativa = screen.getAllByRole('button', { selected: true });
    expect(ativa).toHaveLength(1);
    expect(StyleSheet.flatten(ativa[0].props.style).backgroundColor).toBe(cores.abaAtiva);
  });

  it('tocar em Menu abre a folha sem sair da tela', () => {
    abrir();
    fireEvent.press(screen.getByText('Menu'));
    expect(screen.getByTestId('menu-folha')).toBeTruthy();
    expect(screen.getByText('tela home')).toBeTruthy();
    expect(screen.queryByText('Coleta')).toBeNull();
  });
});
