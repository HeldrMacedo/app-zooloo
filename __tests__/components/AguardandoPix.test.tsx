// @ts-nocheck
import { coresEscuras } from '@/assets/styles/cores';
import AguardandoPix from '@/components/aposta/AguardandoPix';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { PagamentoService } from '@/services/pagamentoService';
import { act, fireEvent, render } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Alert, AppState, StyleSheet } from 'react-native';

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));
jest.mock('@/services/pagamentoService', () => ({ PagamentoService: { consultarPix: jest.fn() } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));

const venda = { chave: 'v-00000001', dono: { vendedor_id: 1 } };
const cobranca = { situacao: 'aguardando', valor: 12.5, url: 'https://checkout.infinitepay.io/x', segundos_restantes: 300, motivo: null };
const props = () => ({ venda, inicial: cobranca, ocupado: false, onPaga: jest.fn(), onDescartar: jest.fn(), onFechar: jest.fn() });
const avancar = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

let aoMudarEstado;
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  WebBrowser.openBrowserAsync.mockResolvedValue({ type: 'opened' });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
    aoMudarEstado = fn;
    return { remove: jest.fn() };
  });
  PagamentoService.consultarPix.mockResolvedValue(cobranca);
});
afterEach(() => jest.useRealTimers());

it('abre o checkout uma vez, mostra valor e contagem, e reabre pelo botão', async () => {
  const tela = render(<AguardandoPix {...props()} />);
  await avancar(0);
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1);
  expect(tela.getByTestId('pix-valor').props.children).toBe('R$ 12,50');
  expect(tela.getByTestId('pix-relogio').props.children).toBe('05:00');
  await avancar(2000);
  expect(tela.getByTestId('pix-relogio').props.children).toBe('04:58');
  WebBrowser.openBrowserAsync.mockRejectedValueOnce(new Error('sem navegador'));
  await act(async () => fireEvent.press(tela.getByTestId('abrir-pix')));
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(2);
  expect(Alert.alert).toHaveBeenCalledWith('Não foi possível abrir o Pix', expect.any(String));
});

it('segue o tema escuro', async () => {
  useColorScheme.mockReturnValue('dark');
  const tela = render(<AguardandoPix {...props()} />);
  await avancar(0);
  expect(StyleSheet.flatten(tela.getByTestId('pix-valor').props.style).color).toBe(coresEscuras.texto);
  useColorScheme.mockReturnValue('light');
});

it('consulta com intervalo crescente e, ao voltar do navegador, na hora', async () => {
  render(<AguardandoPix {...props()} />);
  await avancar(2999);
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(0);
  await avancar(1);
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(1);
  await avancar(3000);
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(2);
  await avancar(3000);
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(2);
  await act(async () => aoMudarEstado('background'));
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(2);
  await act(async () => aoMudarEstado('active'));
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(3);
});

it('paga devolve o bilhete uma vez e para de consultar', async () => {
  const p = props();
  PagamentoService.consultarPix.mockResolvedValue({ ...cobranca, situacao: 'paga', bilhete: { jb_id: 9 } });
  render(<AguardandoPix {...p} />);
  await avancar(30000);
  expect(p.onPaga).toHaveBeenCalledTimes(1);
  expect(p.onPaga).toHaveBeenCalledWith({ jb_id: 9 });
  expect(PagamentoService.consultarPix).toHaveBeenCalledTimes(1);
});

it('expirada continua consultando: o pagamento atrasado ainda vira bilhete', async () => {
  const p = props();
  const expirada = { ...cobranca, situacao: 'expirada', url: null, segundos_restantes: 0 };
  PagamentoService.consultarPix.mockResolvedValue(expirada);
  const tela = render(<AguardandoPix {...p} inicial={{ ...cobranca, segundos_restantes: 2 }} />);
  await avancar(2500);
  expect(tela.getByTestId('pix-situacao').props.children).toBe('Pagamento expirado');
  await avancar(3000);
  expect(tela.queryByTestId('abrir-pix')).toBeNull();
  PagamentoService.consultarPix.mockResolvedValue({ ...expirada, situacao: 'paga', bilhete: { jb_id: 9 } });
  await avancar(10000);
  expect(p.onPaga).toHaveBeenCalledWith({ jb_id: 9 });
});

it('sem resposta avisa e tenta de novo; confirmando não deixa cancelar', async () => {
  PagamentoService.consultarPix.mockRejectedValueOnce(new Error('rede'));
  const tela = render(<AguardandoPix {...props()} />);
  await avancar(3000);
  expect(tela.getByTestId('pix-sem-resposta')).toBeTruthy();
  PagamentoService.consultarPix.mockResolvedValue({ ...cobranca, situacao: 'confirmando', url: null });
  await avancar(10000);
  expect(tela.queryByTestId('pix-sem-resposta')).toBeNull();
  expect(tela.queryByTestId('cancelar-pix')).toBeNull();
});

it('cancelar pede confirmação; encerrada volta direto e não consulta', async () => {
  const p = props();
  const tela = render(<AguardandoPix {...p} />);
  fireEvent.press(tela.getByTestId('cancelar-pix'));
  expect(p.onDescartar).not.toHaveBeenCalled();
  Alert.alert.mock.calls[0][2].find((b) => b.text === 'Cancelar venda').onPress();
  expect(p.onDescartar).toHaveBeenCalledTimes(1);
  tela.unmount();

  const q = props();
  const fim = render(<AguardandoPix {...q} inicial={{ ...cobranca, situacao: 'estorno', url: null }} />);
  await avancar(20000);
  expect(PagamentoService.consultarPix).not.toHaveBeenCalled();
  expect(fim.getByTestId('pix-motivo')).toBeTruthy();
  fireEvent.press(fim.getByTestId('cancelar-pix'));
  expect(q.onDescartar).toHaveBeenCalledTimes(1);
});

it('sem URL ainda: botão desligado até a consulta trazer o link', async () => {
  const tela = render(<AguardandoPix {...props()} inicial={{ ...cobranca, url: null }} />);
  expect(tela.getByText('Gerando Pix...')).toBeTruthy();
  expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  await avancar(3000);
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1);
});
