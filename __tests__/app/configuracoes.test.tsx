// @ts-nocheck
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import React from 'react';
import { Alert, FlatList } from 'react-native';
import { router } from 'expo-router';
import ConfiguracoesScreen from '@/app/(tabs)/configuracoes';
import { coresClaras } from '@/assets/styles/cores';
import { aplicarPreferenciaTema, carregarPreferenciaTema, salvarPreferenciaTema } from '@/services/preferenciaTema';
import { PrinterService } from '@/services/PrinterService';

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props: { name: string }) => React.createElement(Text, null, props.name) };
});

let mockAoFocar: () => void;
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: (cb: () => void) => {
    mockAoFocar = cb;
    require('react').useEffect(cb, [cb]);
  },
}));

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
    connect: jest.fn(),
    disconnect: jest.fn(),
  },
}));

jest.mock('@/services/preferenciaTema', () => ({
  carregarPreferenciaTema: jest.fn(),
  aplicarPreferenciaTema: jest.fn(),
  salvarPreferenciaTema: jest.fn(),
}));

const svc = PrinterService as jest.Mocked<typeof PrinterService>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  carregarPreferenciaTema.mockResolvedValue('automatico');
  salvarPreferenciaTema.mockResolvedValue(undefined);
  svc.isInternalPrinterAvailable.mockResolvedValue(true);
  svc.getPreferenciaImpressora.mockResolvedValue('auto');
  svc.getColunasBluetooth.mockResolvedValue(32);
  svc.colunasDoBackend.mockResolvedValue(32);
  svc.ensureBluetoothPermissions.mockResolvedValue(true);
  svc.getPreferredPrinter.mockResolvedValue(null);
  svc.getPairedDevices.mockResolvedValue([]);
  svc.isConnected.mockResolvedValue(false);
  svc.ensureConnected.mockImplementation(() => svc.isConnected());
});

describe('Ajustes — aparência', () => {
  it('tocar em Escuro aplica na hora, salva e marca', async () => {
    const { getByTestId } = render(<ConfiguracoesScreen />);
    await waitFor(() => expect(getByTestId('tema-automatico')).toBeSelected());
    await act(async () => {
      fireEvent.press(getByTestId('tema-escuro'));
    });
    expect(aplicarPreferenciaTema).toHaveBeenCalledWith('escuro');
    expect(salvarPreferenciaTema).toHaveBeenCalledWith('escuro');
    expect(getByTestId('tema-escuro')).toBeSelected();
    expect(getByTestId('tema-automatico')).not.toBeSelected();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('reabrir a tela mostra a escolha salva', async () => {
    carregarPreferenciaTema.mockResolvedValue('escuro');
    const { getByTestId } = render(<ConfiguracoesScreen />);
    await waitFor(() => expect(getByTestId('tema-escuro')).toBeSelected());
    expect(getByTestId('tema-claro')).not.toBeSelected();
  });

  it('se salvar falhar, avisa e mantém a escolha na sessão', async () => {
    salvarPreferenciaTema.mockRejectedValue(new Error('disco cheio'));
    const { getByTestId } = render(<ConfiguracoesScreen />);
    await waitFor(() => expect(getByTestId('tema-automatico')).toBeSelected());
    await act(async () => {
      fireEvent.press(getByTestId('tema-claro'));
    });
    expect(aplicarPreferenciaTema).toHaveBeenCalledWith('claro');
    expect(getByTestId('tema-claro')).toBeSelected();
    expect(Alert.alert).toHaveBeenCalledWith('Aparência', expect.stringContaining('até fechar o app'));
  });

  it('leitura atrasada não desfaz a escolha já tocada', async () => {
    let responder;
    carregarPreferenciaTema.mockReturnValue(new Promise((r) => (responder = r)));
    const { findByTestId, getByTestId } = render(<ConfiguracoesScreen />);
    const escuro = await findByTestId('tema-escuro');
    await act(async () => {
      fireEvent.press(escuro);
    });
    await act(async () => responder('automatico'));
    expect(getByTestId('tema-escuro')).toBeSelected();
  });
});

describe('Ajustes — impressora interna da maquineta', () => {
  it('na maquineta mostra a escolha com a opção salva marcada', async () => {
    svc.getPreferenciaImpressora.mockResolvedValue('internal');
    const { findByTestId, getByTestId } = render(<ConfiguracoesScreen />);
    expect(await findByTestId('escolha-impressora')).toBeTruthy();
    await waitFor(() =>
      expect(getByTestId('impressora-internal')).toHaveStyle({ backgroundColor: coresClaras.botao }),
    );
    expect(getByTestId('impressora-auto')).toHaveStyle({ backgroundColor: coresClaras.superficie });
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

describe('Ajustes — conexão perdida', () => {
  it('cupom de teste que falha tira a marca de conectada e mantém a preferida', async () => {
    svc.isInternalPrinterAvailable.mockResolvedValue(false);
    svc.getPreferredPrinter.mockResolvedValue({ name: 'MTP-II', macAddress: 'AA:BB' });
    svc.getPairedDevices.mockResolvedValue([{ name: 'MTP-II', macAddress: 'AA:BB' }]);
    svc.isConnected.mockResolvedValue(true);
    svc.imprimir.mockImplementation(async () => {
      svc.isConnected.mockResolvedValue(false);
      return { ok: false, motivo: 'erro', mensagem: 'Falha ao imprimir.' };
    });
    const { findByText, getByText, queryByText } = render(<ConfiguracoesScreen />);
    await findByText('Desconectar');
    await act(async () => {
      fireEvent.press(getByText('Imprimir Cupom de Teste'));
    });
    expect(queryByText('Desconectar')).toBeNull();
    expect(getByText('Preferida: MTP-II (AA:BB)')).toBeTruthy();
  });

  it.each([
    ['ao voltar para a aba', async () => mockAoFocar()],
    ['ao atualizar sem conseguir reconectar', async (tela) => fireEvent.press(tela.getByText('Atualizar'))],
  ])('%s, conexão perdida em outra tela tira a marca de conectada', async (_caso, acao) => {
    svc.getPreferredPrinter.mockResolvedValue({ name: 'MTP-II', macAddress: 'AA:BB' });
    svc.isConnected.mockResolvedValue(true);
    const tela = render(<ConfiguracoesScreen />);
    await tela.findByText('Desconectar');
    svc.isConnected.mockResolvedValue(false);
    await act(async () => {
      await acao(tela);
    });
    expect(tela.queryByText('Desconectar')).toBeNull();
  });

  it('trocar para uma impressora desligada tira a marca da anterior', async () => {
    svc.getPreferredPrinter.mockResolvedValue({ name: 'MTP-II', macAddress: 'AA:BB' });
    svc.getPairedDevices.mockResolvedValue([{ name: 'OUTRA', macAddress: 'CC:DD' }]);
    svc.isConnected.mockResolvedValue(true);
    svc.connect.mockResolvedValue(false);
    const { findByText, getByText, queryByText } = render(<ConfiguracoesScreen />);
    await findByText('Desconectar');
    await act(async () => {
      fireEvent.press(getByText('OUTRA'));
    });
    expect(queryByText('Desconectar')).toBeNull();
  });

  it('reconexão feita em outra tela aparece ao voltar para a aba', async () => {
    svc.getPreferredPrinter.mockResolvedValue({ name: 'MTP-II', macAddress: 'AA:BB' });
    const { findByText, getByText, queryByText } = render(<ConfiguracoesScreen />);
    await findByText('Preferida: MTP-II (AA:BB)');
    expect(queryByText('Desconectar')).toBeNull();
    svc.isConnected.mockResolvedValue(true);
    await act(async () => mockAoFocar());
    expect(getByText('Desconectar')).toBeTruthy();
  });
});

describe('Ajustes — largura da impressora Bluetooth', () => {
  it('mostra a largura salva, também no celular sem impressora interna', async () => {
    svc.isInternalPrinterAvailable.mockResolvedValue(false);
    svc.getColunasBluetooth.mockResolvedValue(48);
    const { findByTestId, getByTestId } = render(<ConfiguracoesScreen />);
    await findByTestId('colunas-48');
    await waitFor(() => expect(getByTestId('colunas-48')).toHaveStyle({ backgroundColor: coresClaras.botao }));
    expect(getByTestId('colunas-32')).toHaveStyle({ backgroundColor: coresClaras.superficie });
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
    expect(getByTestId('colunas-48')).toHaveStyle({ backgroundColor: coresClaras.botao });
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

it('abre o diagnóstico', async () => {
  const { findByTestId } = render(<ConfiguracoesScreen />);
  fireEvent.press(await findByTestId('abrir-diagnostico'));
  expect(router.push).toHaveBeenCalledWith('/conta/diagnostico');
});
