import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/assets/styles/colors';
import { Collapsible } from '@/components/ui/collapsible';
import { Screen, type ScreenSafePreset } from '@/components/ui/screen';
import { TabBarBackground } from '@/components/ui/tab-bar-background';
import { Colors } from '@/constants/theme';
import { SYSTEM_BAR_COLOR } from '@/constants/system-bars';
import { useColorScheme } from '@/hooks/use-color-scheme';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: jest.fn() }));
jest.mock('@/hooks/use-system-bars', () => ({ useSystemBars: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn() }));
jest.mock('expo-symbols', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { SymbolView: (props: object) => React.createElement(View, { testID: 'simbolo', ...props }) };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { __esModule: true, default: (props: { name: string }) => React.createElement(Text, props, props.name) };
});

const insets = (bottom: number) =>
  (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 30, bottom, left: 0, right: 0 });
const estilo = (no: { props: { style?: any } }) => StyleSheet.flatten(no.props.style) as Record<string, unknown>;

beforeEach(() => {
  insets(20);
  (useColorScheme as jest.Mock).mockReturnValue('light');
});

describe('Collapsible', () => {
  it.each([
    ['light', Colors.light.icon],
    ['dark', Colors.dark.icon],
    [null, Colors.light.icon],
  ])('abre e fecha ao tocar no título (tema %s)', (tema, cor) => {
    (useColorScheme as jest.Mock).mockReturnValue(tema);
    const { getByText, getByTestId, queryByText } = render(
      <Collapsible title="Ajuda">
        <Text>Conteúdo</Text>
      </Collapsible>,
    );
    expect(queryByText('Conteúdo')).toBeNull();
    expect(getByTestId('simbolo').props.tintColor).toBe(cor);

    fireEvent.press(getByText('Ajuda'));
    expect(getByText('Conteúdo')).toBeTruthy();
    expect(estilo(getByTestId('simbolo')).transform).toEqual([{ rotate: '90deg' }]);

    fireEvent.press(getByText('Ajuda'));
    expect(queryByText('Conteúdo')).toBeNull();
  });
});

describe('IconSymbol', () => {
  it('iOS: usa o símbolo nativo com tamanho e peso padrão', () => {
    const { IconSymbol } = require('@/components/ui/icon-symbol.ios.tsx');
    const { getByTestId } = render(<IconSymbol name="house.fill" color="cor" />);
    expect(getByTestId('simbolo').props).toMatchObject({ name: 'house.fill', tintColor: 'cor', weight: 'regular' });
    expect(estilo(getByTestId('simbolo'))).toMatchObject({ width: 24, height: 24 });
  });

  it('Android e web: troca pelo Material Icon equivalente', () => {
    const { IconSymbol } = require('@/components/ui/icon-symbol.tsx');
    const { getByText } = render(<IconSymbol name="paperplane.fill" color="cor" />);
    expect(getByText('send').props).toMatchObject({ size: 24, color: 'cor' });
  });
});

describe('Screen', () => {
  const faixas = (safe?: ScreenSafePreset, extra = {}) => {
    const { toJSON } = render(
      <Screen safe={safe} {...extra}>
        <Text>Corpo</Text>
      </Screen>,
    );
    const filhos = (toJSON() as any).children as any[];
    return filhos.map(estilo).filter((e) => e?.height !== undefined);
  };

  it.each([
    [undefined, [30, 20]],
    ['withHeader', [20]],
    ['withTabBar', [30]],
    ['none', []],
  ] as [ScreenSafePreset | undefined, number[]][])('preset %s pinta as faixas esperadas', (safe, alturas) => {
    expect(faixas(safe).map((e) => e.height)).toEqual(alturas);
  });

  it('faixa inferior é preta por padrão e, sem cor própria, usa a da barra do sistema', () => {
    expect(faixas('withHeader')[0].backgroundColor).toBe(colors.black);
    expect(faixas('withHeader', { styleBarBottom: '' })[0].backgroundColor).toBe(SYSTEM_BAR_COLOR);
  });
});

describe('TabBarBackground', () => {
  it.each([[20, 20], [-1, 0]])('inset inferior %i vira faixa de %i', (inset, altura) => {
    insets(inset);
    const { toJSON } = render(<TabBarBackground />);
    expect(estilo((toJSON() as any).children[0])).toMatchObject({ height: altura, backgroundColor: SYSTEM_BAR_COLOR });
  });
});
