// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import TrocarSenhaScreen from '../../app/conta/senha';
import authService from '@/services/auth';

jest.mock('@/services/auth', () => ({ __esModule: true, default: { trocarSenha: jest.fn() } }));

const preencher = (utils, atual, nova, confirmacao) => {
  fireEvent.changeText(utils.getByTestId('senha-atual'), atual);
  fireEvent.changeText(utils.getByTestId('senha-nova'), nova);
  fireEvent.changeText(utils.getByTestId('senha-confirmacao'), confirmacao);
};

describe('TrocarSenhaScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('não envia com campos vazios', async () => {
    const utils = render(<TrocarSenhaScreen />);
    fireEvent.press(utils.getByText('Trocar senha'));
    expect(await utils.findByText('Preencha todos os campos.')).toBeTruthy();
    expect(authService.trocarSenha).not.toHaveBeenCalled();
  });

  it('não envia se a confirmação não confere', async () => {
    const utils = render(<TrocarSenhaScreen />);
    preencher(utils, '1234', '9876', '9875');
    fireEvent.press(utils.getByText('Trocar senha'));
    expect(await utils.findByText('A confirmação não confere com a nova senha.')).toBeTruthy();
    expect(authService.trocarSenha).not.toHaveBeenCalled();
  });

  it('envia, avisa sobre os outros aparelhos e volta ao confirmar', async () => {
    authService.trocarSenha.mockResolvedValueOnce(undefined);
    const utils = render(<TrocarSenhaScreen />);
    preencher(utils, '1234', '9876', '9876');
    fireEvent.press(utils.getByText('Trocar senha'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(authService.trocarSenha).toHaveBeenCalledWith('1234', '9876');
    const [titulo, texto, botoes] = Alert.alert.mock.calls[0];
    expect(titulo).toBe('Senha alterada');
    expect(texto).toContain('outros aparelhos');
    botoes[0].onPress();
    expect(router.back).toHaveBeenCalled();
  });

  it('mostra a mensagem do backend em caso de erro', async () => {
    authService.trocarSenha.mockRejectedValueOnce(new Error('Senha atual incorreta.'));
    const utils = render(<TrocarSenhaScreen />);
    preencher(utils, '0000', '9876', '9876');
    fireEvent.press(utils.getByText('Trocar senha'));
    expect(await utils.findByText('Senha atual incorreta.')).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('dois toques seguidos enviam uma vez só', async () => {
    let resolver;
    authService.trocarSenha.mockReturnValueOnce(new Promise((r) => (resolver = r)));
    const utils = render(<TrocarSenhaScreen />);
    preencher(utils, '1234', '9876', '9876');
    fireEvent.press(utils.getByText('Trocar senha'));
    fireEvent.press(utils.getByText('Trocando...'));
    resolver();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(authService.trocarSenha).toHaveBeenCalledTimes(1);
  });
});
