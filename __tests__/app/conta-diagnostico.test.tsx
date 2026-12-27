// @ts-nocheck
import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import DiagnosticoScreen from '../../app/conta/diagnostico';
import { verificarConexao } from '@/services/appVersao';
import { esquecerConectividade, registrarResultado } from '@/services/conectividade';
import { geracaoDaSessao } from '@/services/secureStorage';
import { PrinterService } from '@/services/PrinterService';

jest.mock('expo-router', () => ({ useFocusEffect: (cb) => require('react').useEffect(cb, [cb]) }));
jest.mock('@/services/appVersao', () => ({ verificarConexao: jest.fn() }));
const mockVersao = { instalada: 4, situacao: 'ok', info: {} };
jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: () => mockVersao }));
let mockTerminal;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ terminal: mockTerminal }) }));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: {
    getPreferenciaImpressora: jest.fn(),
    resolverBackend: jest.fn(),
    getPreferredPrinter: jest.fn(),
    isConnected: jest.fn(),
    ensureConnected: jest.fn(),
    ensureBluetoothPermissions: jest.fn(),
    connect: jest.fn(),
    imprimir: jest.fn(),
  },
}));

const registrar = (httpStatus, tipo) =>
  registrarResultado({ httpStatus, tipo, inicio: Date.now(), geracao: geracaoDaSessao() });

beforeEach(() => {
  jest.clearAllMocks();
  esquecerConectividade();
  mockVersao.info = {};
  mockTerminal = { terminal_id: 9, serial: 'android-test-serial-001' };
  PrinterService.getPreferenciaImpressora.mockResolvedValue('auto');
  PrinterService.resolverBackend.mockResolvedValue('bluetooth');
  PrinterService.getPreferredPrinter.mockResolvedValue({ name: 'MPT-II', macAddress: 'AA:BB' });
  PrinterService.isConnected.mockResolvedValue(false);
});

describe('DiagnosticoScreen', () => {
  it('mostra versão, serial e impressora sem conectar, imprimir nem consultar', async () => {
    const { findByText, getByText } = render(<DiagnosticoScreen />);
    expect(await findByText('MPT-II')).toBeTruthy();
    expect(getByText('android-test-serial-001')).toBeTruthy();
    expect(getByText('4')).toBeTruthy();
    expect(getByText('Automática (Bluetooth)')).toBeTruthy();
    expect(getByText('Não conectada')).toBeTruthy();
    expect(getByText('Nenhum')).toBeTruthy();
    for (const f of ['ensureConnected', 'ensureBluetoothPermissions', 'connect', 'imprimir']) {
      expect(PrinterService[f]).not.toHaveBeenCalled();
    }
    expect(verificarConexao).not.toHaveBeenCalled();
  });

  it('versão nunca consultada não aparece como em dia', async () => {
    mockVersao.info = null;
    const { findByText, queryByText } = render(<DiagnosticoScreen />);
    expect(await findByText('Não verificada')).toBeTruthy();
    expect(queryByText('Em dia')).toBeNull();
  });

  it('impressora interna não mostra estado de Bluetooth', async () => {
    PrinterService.getPreferenciaImpressora.mockResolvedValue('internal');
    PrinterService.resolverBackend.mockResolvedValue('internal');
    const { findByText, queryByText } = render(<DiagnosticoScreen />);
    expect(await findByText('Interna')).toBeTruthy();
    expect(queryByText('Não conectada')).toBeNull();
  });

  it('avisa quando o serial da sessão é outro', async () => {
    mockTerminal = { terminal_id: 9, serial: 'OUTRO' };
    const { findByText } = render(<DiagnosticoScreen />);
    expect(await findByText('OUTRO')).toBeTruthy();
  });

  it('testar conexão atualiza o estado e trava o botão enquanto roda', async () => {
    let concluir;
    verificarConexao.mockReturnValue(new Promise((r) => { concluir = r; }));
    const { findByText, getByTestId, getByText } = render(<DiagnosticoScreen />);
    await findByText('MPT-II');
    fireEvent.press(getByTestId('testar-conexao'));
    fireEvent.press(getByTestId('testar-conexao'));
    expect(verificarConexao).toHaveBeenCalledTimes(1);
    await act(async () => { registrar(0, 'transporte'); concluir(); });
    expect(getByText('Sem conexão')).toBeTruthy();
    expect(getByText(/^Falha de conexão · /)).toBeTruthy();
  });

  it('recusa mostra só o código', async () => {
    registrar(422, 'recusa');
    const { findByText, getByText } = render(<DiagnosticoScreen />);
    await findByText('MPT-II');
    expect(getByText('Conectado')).toBeTruthy();
    expect(getByText(/^Pedido recusado \(HTTP 422\) · /)).toBeTruthy();
  });
});
