// @ts-nocheck
import React from 'react';
import { AppState } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { AvisosBanca } from '@/components/AvisosBanca';
import { ApiError } from '@/services/apiClient';
import { CircularService } from '@/services/circularService';

const mockFoco = { cb: null, sair: null };
jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useFocusEffect: (cb) => {
      React.useEffect(() => {
        mockFoco.cb = cb;
        mockFoco.sair = cb();
        return () => mockFoco.sair?.();
      }, [cb]);
    },
  };
});
jest.mock('@/services/circularService', () => ({ CircularService: { pendentes: jest.fn(), marcarLida: jest.fn() } }));

const aviso = (id, versao = 'v1') => ({ circular_id: id, titulo: `Aviso ${id}`, mensagem: `Texto ${id} ${versao}`, inicio: '', versao });
const { pendentes, marcarLida } = CircularService;

let aoMudarEstado;
beforeEach(() => {
  jest.resetAllMocks();
  marcarLida.mockResolvedValue({});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
    aoMudarEstado = fn;
    return { remove: () => (aoMudarEstado = null) };
  });
});

const perderFoco = () => act(async () => mockFoco.sair());
const voltarFoco = () => act(async () => void (mockFoco.sair = mockFoco.cb()));

describe('AvisosBanca', () => {
  it('mostra um aviso por vez e registra cada leitura', async () => {
    pendentes.mockResolvedValue([aviso(1), aviso(2)]);
    const tela = render(<AvisosBanca />);
    expect(await tela.findByText('Aviso 1')).toBeTruthy();
    expect(tela.queryByText('Aviso 2')).toBeNull();
    await act(async () => void fireEvent.press(tela.getByTestId('aviso-li')));
    expect(tela.getByText('Aviso 2')).toBeTruthy();
    await act(async () => void fireEvent.press(tela.getByTestId('aviso-li')));
    expect(tela.toJSON()).toBeNull();
    expect(marcarLida.mock.calls.map(([c]) => c.circular_id)).toEqual([1, 2]);
  });

  it('sem avisos ou com falha na consulta não mostra nada; a falha é tentada de novo no próximo foco', async () => {
    pendentes.mockRejectedValueOnce(new ApiError(0, 'sem rede')).mockResolvedValueOnce([aviso(1)]);
    const tela = render(<AvisosBanca />);
    await act(async () => {});
    expect(tela.toJSON()).toBeNull();
    await perderFoco();
    await voltarFoco();
    expect(await tela.findByText('Aviso 1')).toBeTruthy();
  });

  it('"Depois" fecha sem registrar e só volta ao reabrir o app', async () => {
    pendentes.mockResolvedValue([aviso(1), aviso(2)]);
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-depois'));
    expect(tela.toJSON()).toBeNull();
    await perderFoco();
    await voltarFoco();
    expect(pendentes).toHaveBeenCalledTimes(1);
    expect(marcarLida).not.toHaveBeenCalled();
    await act(async () => aoMudarEstado('background'));
    expect(pendentes).toHaveBeenCalledTimes(1);
    await act(async () => aoMudarEstado('active'));
    expect(await tela.findByText('Aviso 1')).toBeTruthy();
  });

  it('app reaberto em outra tela: o aviso volta quando a home recebe o foco', async () => {
    pendentes.mockResolvedValue([aviso(1)]);
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-depois'));
    await perderFoco();
    await act(async () => aoMudarEstado('active'));
    expect(tela.toJSON()).toBeNull();
    expect(pendentes).toHaveBeenCalledTimes(1);
    await voltarFoco();
    expect(await tela.findByText('Aviso 1')).toBeTruthy();
  });

  it('consulta anterior à leitura não traz o aviso lido de volta', async () => {
    let responder;
    pendentes.mockResolvedValueOnce([aviso(1)]).mockReturnValueOnce(new Promise((r) => (responder = r))).mockResolvedValueOnce([]);
    const tela = render(<AvisosBanca />);
    await tela.findByText('Aviso 1');
    await act(async () => aoMudarEstado('active'));
    await act(async () => void fireEvent.press(tela.getByTestId('aviso-li')));
    await act(async () => responder([aviso(1)]));
    expect(tela.toJSON()).toBeNull();
  });

  it('aviso aberto some ao sair da home e volta com ela', async () => {
    pendentes.mockResolvedValue([aviso(1)]);
    const tela = render(<AvisosBanca />);
    await tela.findByText('Aviso 1');
    await perderFoco();
    expect(tela.toJSON()).toBeNull();
    await voltarFoco();
    expect(tela.getByText('Aviso 1')).toBeTruthy();
  });

  it('app reaberto durante o envio não esconde a recusa: mostra o texto novo', async () => {
    let recusar;
    pendentes.mockResolvedValueOnce([aviso(1)]).mockResolvedValueOnce([aviso(1)]).mockResolvedValueOnce([aviso(1, 'v2')]);
    marcarLida.mockReturnValueOnce(new Promise((_, r) => (recusar = r)));
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-li'));
    await act(async () => aoMudarEstado('active'));
    await act(async () => recusar(new ApiError(422, 'O aviso mudou. Leia de novo.')));
    expect(tela.getByText('Texto 1 v2')).toBeTruthy();
  });

  it('recusa que chega fora da home recarrega na volta', async () => {
    let recusar;
    pendentes.mockResolvedValueOnce([aviso(1)]).mockResolvedValueOnce([aviso(1, 'v2')]);
    marcarLida.mockReturnValueOnce(new Promise((_, r) => (recusar = r)));
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-li'));
    await perderFoco();
    await act(async () => recusar(new ApiError(422, 'O aviso mudou. Leia de novo.')));
    expect(pendentes).toHaveBeenCalledTimes(1);
    await voltarFoco();
    expect(tela.getByText('Texto 1 v2')).toBeTruthy();
  });

  it('resposta que chega fora da home não abre sobre a venda', async () => {
    let responder;
    pendentes.mockReturnValueOnce(new Promise((r) => (responder = r))).mockResolvedValueOnce([aviso(2)]);
    const tela = render(<AvisosBanca />);
    await perderFoco();
    await act(async () => responder([aviso(1)]));
    expect(tela.toJSON()).toBeNull();
    await voltarFoco();
    expect(await tela.findByText('Aviso 2')).toBeTruthy();
  });

  it('sem conexão ao registrar mantém o aviso, explica e deixa sair', async () => {
    pendentes.mockResolvedValue([aviso(1)]);
    marcarLida.mockRejectedValueOnce(new ApiError(0, 'sem rede'));
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-li'));
    expect(await tela.findByText(/Não foi possível registrar/)).toBeTruthy();
    fireEvent.press(tela.getByTestId('aviso-depois'));
    expect(tela.toJSON()).toBeNull();
  });

  it('aviso trocado pela banca: recusa do servidor recarrega o texto novo', async () => {
    pendentes.mockResolvedValueOnce([aviso(1)]).mockResolvedValueOnce([aviso(1, 'v2')]);
    marcarLida.mockRejectedValueOnce(new ApiError(422, 'O aviso mudou. Leia de novo.'));
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-li'));
    expect(await tela.findByText('Texto 1 v2')).toBeTruthy();
  });

  it('"Depois" durante o envio não reabre, mesmo se o servidor recusar', async () => {
    pendentes.mockResolvedValue([aviso(1)]);
    let recusar;
    marcarLida.mockReturnValueOnce(new Promise((_, r) => (recusar = r)));
    const tela = render(<AvisosBanca />);
    fireEvent.press(await tela.findByTestId('aviso-li'));
    fireEvent.press(tela.getByTestId('aviso-depois'));
    await act(async () => recusar(new ApiError(422, 'O aviso mudou. Leia de novo.')));
    expect(tela.toJSON()).toBeNull();
    expect(pendentes).toHaveBeenCalledTimes(1);
  });

  it('dois toques registram uma vez', async () => {
    pendentes.mockResolvedValue([aviso(1)]);
    let concluir;
    marcarLida.mockReturnValueOnce(new Promise((r) => (concluir = r)));
    const tela = render(<AvisosBanca />);
    const botao = await tela.findByTestId('aviso-li');
    fireEvent.press(botao);
    fireEvent.press(botao);
    await act(async () => concluir({}));
    expect(marcarLida).toHaveBeenCalledTimes(1);
  });
});
