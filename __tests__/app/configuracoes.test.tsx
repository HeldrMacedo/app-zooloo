// @ts-nocheck
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import ConfiguracoesScreen from '../../app/(tabs)/configuracoes';
import { colors } from '@/assets/styles/colors';
import { PrinterService } from '@/services/PrinterService';

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props: { name: string }) => React.createElement(Text, null, props.name) };
});

jest.mock('@/services/PrinterService', () => ({
  PrinterService: {
    isInternalPrinterAvailable: jest.fn(),
    getPreferenciaImpressora: jest.fn(),
    setPreferenciaImpressora: jest.fn(),
    ensureBluetoothPermissions: jest.fn(),
    getPreferredPrinter: jest.fn(),
    getPairedDevices: jest.fn(),
    isConnected: jest.fn(),
    ensureConnected: jest.fn(),
    imprimir: jest.fn(),
  },
}));

const svc = PrinterService as jest.Mocked<typeof PrinterService>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  svc.isInternalPrinterAvailable.mockResolvedValue(true);
  svc.getPreferenciaImpressora.mockResolvedValue('auto');
  svc.ensureBluetoothPermissions.mockResolvedValue(true);
  svc.getPreferredPrinter.mockResolvedValue(null);
  svc.getPairedDevices.mockResolvedValue([]);
  svc.isConnected.mockResolvedValue(false);
  svc.ensureConnected.mockResolvedValue(false);
});

describe('Ajustes — impressora interna da maquineta', () => {
  it('na maquineta mostra a escolha com a opção salva marcada', async () => {
    svc.getPreferenciaImpressora.mockResolvedValue('internal');
    const { findByTestId, getByTestId } = render(<ConfiguracoesScreen />);
    expect(await findByTestId('escolha-impressora')).toBeTruthy();
    await waitFor(() =>
      expect(getByTestId('impressora-internal')).toHaveStyle({ backgroundColor: colors.blue[600] }),
    );
    expect(getByTestId('impressora-auto')).toHaveStyle({ backgroundColor: colors.white });
  });

  it('escolher Bluetooth salva a preferência', async () => {
    const { findByTestId } = render(<ConfiguracoesScreen />);
    const botao = await findByTestId('impressora-bluetooth');
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(svc.setPreferenciaImpressora).toHaveBeenCalledWith('bluetooth');
  });

  it('celular comum não mostra a escolha', async () => {
    svc.isInternalPrinterAvailable.mockResolvedValue(false);
    const { findByText, queryByTestId } = render(<ConfiguracoesScreen />);
    expect(await findByText(/não tem impressora interna/)).toBeTruthy();
    expect(queryByTestId('escolha-impressora')).toBeNull();
  });

  it('cupom de teste na maquineta imprime sem impressora Bluetooth', async () => {
    svc.imprimir.mockResolvedValue({ ok: true });
    const { findByText } = render(<ConfiguracoesScreen />);
    const botao = await findByText('Imprimir Cupom de Teste');
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(svc.imprimir).toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Sucesso', 'Cupom de teste enviado para a impressora.');
  });

  it('cupom de teste com falha mostra o motivo da impressora', async () => {
    svc.imprimir.mockResolvedValue({
      ok: false,
      motivo: 'sem-papel',
      mensagem: 'Impressora sem papel ou com a tampa aberta.',
    });
    const { findByText } = render(<ConfiguracoesScreen />);
    const botao = await findByText('Imprimir Cupom de Teste');
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Impressora sem papel ou com a tampa aberta.');
  });
});
