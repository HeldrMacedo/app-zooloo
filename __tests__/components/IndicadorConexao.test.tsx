// @ts-nocheck
import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { AppState } from 'react-native';
import { IndicadorConexao } from '@/components/IndicadorConexao';
import { verificarConexao } from '@/services/appVersao';
import { esquecerConectividade, registrarInicio, registrarResultado } from '@/services/conectividade';

jest.mock('@/services/appVersao', () => ({ verificarConexao: jest.fn() }));
let mockFocado = true;
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useFocusEffect: (cb) => require('react').useEffect(() => (mockFocado ? cb() : undefined), [cb, mockFocado]),
}));

let mudarEstado;
const remover = jest.fn();
const responder = (status = 200) => {
  registrarInicio();
  registrarResultado({ httpStatus: status, tipo: status === 200 ? null : status === 0 ? 'transporte' : 'servidor', inicio: Date.now(), geracao: 0 });
};
const avancar = (ms) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockFocado = true;
  esquecerConectividade();
  AppState.currentState = 'active';
  verificarConexao.mockImplementation(async () => responder());
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
    mudarEstado = (e) => { AppState.currentState = e; fn(e); };
    return { remove: remover };
  });
});
afterEach(() => jest.useRealTimers());

describe('IndicadorConexao', () => {
  it('sem sinal mostra que está verificando e consulta', async () => {
    verificarConexao.mockReturnValue(new Promise(() => {}));
    const { getByText } = render(<IndicadorConexao />);
    expect(getByText('Verificando conexão')).toBeTruthy();
    await avancar(0);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
    // Chamada em aberto: nada se sobrepõe.
    await avancar(300_000);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
  });

  it('só consulta depois de 60 s sem chamada; tráfego real adia', async () => {
    responder();
    render(<IndicadorConexao />);
    await avancar(59_000);
    expect(verificarConexao).not.toHaveBeenCalled();
    act(() => responder());
    await avancar(59_000);
    expect(verificarConexao).not.toHaveBeenCalled();
    await avancar(1_000);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
    await avancar(60_000);
    expect(verificarConexao).toHaveBeenCalledTimes(2);
  });

  it('conta os 60 s do fim da chamada lenta, não do início', async () => {
    registrarInicio();
    render(<IndicadorConexao />);
    await avancar(14_000);
    act(() => registrarResultado({ httpStatus: 200, tipo: null, inicio: Date.now() - 14_000, geracao: 0 }));
    await avancar(59_000);
    expect(verificarConexao).not.toHaveBeenCalled();
    await avancar(1_000);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
  });

  it('relógio atrasado não congela o sinal', async () => {
    responder();
    render(<IndicadorConexao />);
    jest.setSystemTime(Date.now() - 3_600_000);
    await avancar(60_000);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
  });

  it('para em segundo plano e consulta ao voltar', async () => {
    responder();
    render(<IndicadorConexao />);
    act(() => mudarEstado('background'));
    await avancar(600_000);
    expect(verificarConexao).not.toHaveBeenCalled();
    act(() => mudarEstado('active'));
    await avancar(0);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
  });

  it('fora da home ou desmontado não deixa timer', async () => {
    responder();
    const { rerender, unmount } = render(<IndicadorConexao />);
    mockFocado = false;
    rerender(<IndicadorConexao />);
    await avancar(600_000);
    expect(verificarConexao).not.toHaveBeenCalled();
    expect(remover).toHaveBeenCalledTimes(1);
    mockFocado = true;
    rerender(<IndicadorConexao />);
    unmount();
    await avancar(600_000);
    expect(verificarConexao).not.toHaveBeenCalled();
    expect(remover).toHaveBeenCalledTimes(2);
  });

  it('sair com a consulta em aberto não agenda outra', async () => {
    let concluir;
    verificarConexao.mockReturnValue(new Promise((r) => { concluir = r; }));
    const { unmount } = render(<IndicadorConexao />);
    await avancar(0);
    unmount();
    await act(async () => concluir());
    await avancar(600_000);
    expect(verificarConexao).toHaveBeenCalledTimes(1);
  });

  it('distingue sem conexão, servidor indisponível e recuperação', () => {
    const { getByText } = render(<IndicadorConexao />);
    act(() => responder(0));
    expect(getByText('Sem conexão')).toBeTruthy();
    act(() => responder(503));
    expect(getByText('Servidor indisponível')).toBeTruthy();
    act(() => responder());
    expect(getByText(/^Conectado · \d{2}:\d{2}$/)).toBeTruthy();
  });

  it('toque abre o diagnóstico', () => {
    const { getByTestId } = render(<IndicadorConexao />);
    fireEvent.press(getByTestId('indicador-conexao'));
    expect(router.push).toHaveBeenCalledWith('/conta/diagnostico');
  });
});
