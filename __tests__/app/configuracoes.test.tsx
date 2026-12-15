// @ts-nocheck
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import React from 'react';
import { Alert, FlatList } from 'react-native';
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
    getColunasBluetooth: jest.fn(),
    setColunasBluetooth: jest.fn(),
    colunasDoBackend: jest.fn(),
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
  svc.getColunasBluetooth.mockResolvedValue(32);
  svc.colunasDoBackend.mockResolvedValue(32);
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

describe('Ajustes — largura da impressora Bluetooth', () => {
  it('mostra a largura salva, também no celular sem impressora interna', async () => {
    svc.isInternalPrinterAvailable.mockResolvedValue(false);
    svc.getColunasBluetooth.mockResolvedValue(48);
    const { findByTestId, getByTestId } = render(<ConfiguracoesScreen />);
    await findByTestId('colunas-48');
    await waitFor(() => expect(getByTestId('colunas-48')).toHaveStyle({ backgroundColor: colors.blue[600] }));
    expect(getByTestId('colunas-32')).toHaveStyle({ backgroundColor: colors.white });
  });

  it('controles rolam junto com a lista, para caber em tela baixa', async () => {
    svc.getPreferredPrinter.mockResolvedValue({ name: 'MTP-II', macAddress: 'AA:BB' });
    svc.getPairedDevices.mockResolvedValue([{ name: 'MTP-II', macAddress: 'AA:BB' }]);
    const { findByText, UNSAFE_getByType } = render(<ConfiguracoesScreen />);
    await findByText('AA:BB');
    const lista = within(UNSAFE_getByType(FlatList));
    expect(lista.getByTestId('colunas-48')).toBeTruthy();
    expect(lista.getByTestId('escolha-impressora')).toBeTruthy();
    expect(lista.getByText('Limpar')).toBeTruthy();
  });

  it('escolher 80 mm salva 48 colunas e marca a opção', async () => {
    const { findByTestId, getByTestId } = render(<ConfiguracoesScreen />);
    const botao = await findByTestId('colunas-48');
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(svc.setColunasBluetooth).toHaveBeenCalledWith(48);
    expect(getByTestId('colunas-48')).toHaveStyle({ backgroundColor: colors.blue[600] });
  });

  it('− e + ajustam de uma em uma coluna e salvam', async () => {
    svc.getColunasBluetooth.mockResolvedValue(41);
    const { findByText, getByTestId, getByText } = render(<ConfiguracoesScreen />);
    await findByText('41 colunas');
    await act(async () => {
      fireEvent.press(getByTestId('colunas-mais'));
    });
    expect(getByText('42 colunas')).toBeTruthy();
    expect(svc.setColunasBluetooth).toHaveBeenLastCalledWith(42);
    await act(async () => {
      fireEvent.press(getByTestId('colunas-menos'));
    });
    expect(svc.setColunasBluetooth).toHaveBeenLastCalledWith(41);
  });

  it.each([
    [24, 'colunas-menos'],
    [80, 'colunas-mais'],
  ])('em %i colunas o botão %s não passa do limite', async (colunas, botao) => {
    svc.getColunasBluetooth.mockResolvedValue(colunas);
    const { findByText, getByTestId } = render(<ConfiguracoesScreen />);
    await findByText(`${colunas} colunas`);
    await act(async () => {
      fireEvent.press(getByTestId(botao));
    });
    expect(svc.setColunasBluetooth).not.toHaveBeenCalled();
  });

  it.each([24, 80])('cupom de teste em %i colunas tem régua inteira e nenhuma linha maior', async (colunas) => {
    svc.imprimir.mockResolvedValue({ ok: true });
    svc.colunasDoBackend.mockResolvedValue(colunas);
    const { findByText } = render(<ConfiguracoesScreen />);
    const botao = await findByText('Imprimir Cupom de Teste');
    await act(async () => {
      fireEvent.press(botao);
    });
    const linhas = svc.imprimir.mock.calls[0][0];
    expect(linhas.filter((l) => l.length > colunas)).toEqual([]);
    expect(linhas.some((l) => /^0123456789\d+$/.test(l) && l.length === colunas)).toBe(true);
  });

  it('cupom de teste leva uma régua na largura da impressora', async () => {
    svc.imprimir.mockResolvedValue({ ok: true });
    svc.colunasDoBackend.mockResolvedValue(48);
    const { findByText } = render(<ConfiguracoesScreen />);
    const botao = await findByText('Imprimir Cupom de Teste');
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(svc.imprimir.mock.calls[0][0]).toContain('012345678901234567890123456789012345678901234567');
  });
});
