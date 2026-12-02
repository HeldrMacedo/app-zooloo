// @ts-nocheck
import React from 'react';
import { Alert, Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import AtualizarScreen from '../../app/atualizar';
import { useAppVersao } from '@/context/AppVersaoContext';
import { baixarEInstalar } from '@/services/atualizacaoApk';

jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: jest.fn() }));
jest.mock('@/services/atualizacaoApk', () => ({ baixarEInstalar: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const verificar = jest.fn(async () => {});
function versao(situacao, url_apk = 'https://x/zooloo-7.apk') {
  useAppVersao.mockReturnValue({
    situacao,
    instalada: 5,
    info: { versao_minima: 6, versao_atual: 7, url_apk },
    verificar,
  });
}

describe('AtualizarScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('mostra versões e baixa o APK publicado', async () => {
    versao('obrigatoria');
    baixarEInstalar.mockResolvedValue(undefined);
    const { getByText, getByTestId } = render(<AtualizarScreen />);
    getByText('Instalada: 5');
    getByText('Disponível: 7');
    fireEvent.press(getByTestId('btn-baixar'));
    await waitFor(() => expect(baixarEInstalar).toHaveBeenCalledWith('https://x/zooloo-7.apk', expect.any(Function)));
  });

  it('erro no download oferece abrir no navegador', async () => {
    versao('obrigatoria');
    baixarEInstalar.mockRejectedValue(new Error('Download falhou (HTTP 404)'));
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = render(<AtualizarScreen />);
    fireEvent.press(getByTestId('btn-baixar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const botoes = Alert.alert.mock.calls[0][2];
    botoes.find((b) => b.text === 'Abrir no navegador').onPress();
    expect(abrir).toHaveBeenCalledWith('https://x/zooloo-7.apk');
  });

  it('sem URL publicada, botão desabilitado e orientação ao suporte', () => {
    versao('obrigatoria', null);
    const { getByTestId, getByText } = render(<AtualizarScreen />);
    expect(getByTestId('btn-baixar').props.accessibilityState.disabled).toBe(true);
    getByText('Link do APK não configurado. Fale com o suporte da banca.');
  });

  it('versão em dia avisa e permite verificar de novo', () => {
    versao('ok');
    const { getByText, getByTestId } = render(<AtualizarScreen />);
    getByText('O app está atualizado.');
    fireEvent.press(getByTestId('btn-verificar'));
    expect(verificar).toHaveBeenCalledWith(true);
  });
});
