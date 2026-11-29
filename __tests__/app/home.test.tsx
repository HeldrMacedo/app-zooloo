// @ts-nocheck
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import HomeScreen from '../../app/(tabs)/index';

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ logout: jest.fn(), isLoading: false }),
}));

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

describe('HomeScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('abre o fluxo de aposta do Jogo do Bicho', () => {
    const { getByText } = render(<HomeScreen />);
    fireEvent.press(getByText('Jogo do Bicho'));
    expect(router.push).toHaveBeenCalledWith('/aposta/modalidades');
  });
});
