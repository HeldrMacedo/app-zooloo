// @ts-nocheck
import React from 'react';
import { Linking } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import LerBilheteScreen from '../../app/bilhete/ler';
import { BilheteService } from '@/services/bilheteService';
import { MSG_CODIGO_INVALIDO } from '@/utils/qrCode';

jest.mock('@/services/bilheteService', () => ({
  BilheteService: { porAutorizacao: jest.fn() },
}));

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn() },
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

// Câmera falsa: guarda o último onBarcodeScanned para o teste "ler" um QR.
let lerQr: ((r: { data: string }) => void) | undefined;
const mockPedirPermissao = jest.fn();
let mockPermissao: unknown = { granted: true, canAskAgain: true };
jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    CameraView: (props) => {
      lerQr = props.onBarcodeScanned;
      return React.createElement(View, { testID: props.testID });
    },
    useCameraPermissions: () => [mockPermissao, mockPedirPermissao],
  };
});

const { router } = require('expo-router');
const porAutorizacao = BilheteService.porAutorizacao as jest.Mock;

describe('LerBilheteScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lerQr = undefined;
    mockPermissao = { granted: true, canAskAgain: true };
  });

  it('ler o QR busca pelo código e abre o detalhe do bilhete', async () => {
    porAutorizacao.mockResolvedValue({ jb_id: 42 });
    render(<LerBilheteScreen />);

    await act(async () => {
      lerQr!({ data: '261115d0ebbb' });
    });

    expect(porAutorizacao).toHaveBeenCalledWith('261115D0EBBB');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/bilhete/[id]', params: { id: '42' } });
  });

  it('código que o backend não acha mostra a mensagem dele e não abre nada', async () => {
    porAutorizacao.mockRejectedValue(new Error('Bilhete não encontrado'));
    const { findByText } = render(<LerBilheteScreen />);

    await act(async () => {
      lerQr!({ data: '261115D0EBBB' });
    });

    expect(await findByText('Bilhete não encontrado')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('o mesmo QR que falhou não é buscado de novo até "Ler novamente"', async () => {
    porAutorizacao.mockRejectedValue(new Error('Bilhete não encontrado'));
    const { getByText } = render(<LerBilheteScreen />);

    await act(async () => {
      lerQr!({ data: '261115D0EBBB' });
    });
    await act(async () => {
      lerQr!({ data: '261115D0EBBB' });
    });
    expect(porAutorizacao).toHaveBeenCalledTimes(1);

    fireEvent.press(getByText('Ler novamente'));
    await act(async () => {
      lerQr!({ data: '261115D0EBBB' });
    });
    expect(porAutorizacao).toHaveBeenCalledTimes(2);
  });

  it('QR que não é de bilhete (ex.: link) é recusado sem chamar o backend', async () => {
    const { findByText } = render(<LerBilheteScreen />);

    await act(async () => {
      lerQr!({ data: 'https://exemplo.com/pix' });
    });

    expect(await findByText(MSG_CODIGO_INVALIDO)).toBeTruthy();
    expect(porAutorizacao).not.toHaveBeenCalled();
  });

  it('digitar o código e tocar em Buscar abre o bilhete', async () => {
    porAutorizacao.mockResolvedValue({ jb_id: 7 });
    const { getByTestId } = render(<LerBilheteScreen />);

    fireEvent.changeText(getByTestId('codigo-manual'), ' 261115d0ebbb ');
    await act(async () => {
      fireEvent.press(getByTestId('buscar-codigo'));
    });

    expect(porAutorizacao).toHaveBeenCalledWith('261115D0EBBB');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/bilhete/[id]', params: { id: '7' } });
  });

  it('pede a permissão da câmera ao abrir quando ainda pode perguntar', () => {
    mockPermissao = { granted: false, canAskAgain: true };
    const { getByTestId, getByText } = render(<LerBilheteScreen />);

    expect(mockPedirPermissao).toHaveBeenCalled();
    expect(getByTestId('camera-sem-permissao')).toBeTruthy();
    expect(getByText('Permitir câmera')).toBeTruthy();
  });

  it('permissão recusada de vez: oferece os ajustes e mantém a digitação', async () => {
    mockPermissao = { granted: false, canAskAgain: false };
    const abrirAjustes = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    porAutorizacao.mockResolvedValue({ jb_id: 9 });
    const { getByText, getByTestId, queryByTestId } = render(<LerBilheteScreen />);

    expect(mockPedirPermissao).not.toHaveBeenCalled();
    expect(queryByTestId('camera-leitor')).toBeNull();
    fireEvent.press(getByText('Abrir ajustes'));
    expect(abrirAjustes).toHaveBeenCalled();

    fireEvent.changeText(getByTestId('codigo-manual'), '261115D0EBBB');
    await act(async () => {
      fireEvent.press(getByTestId('buscar-codigo'));
    });
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
  });
});
