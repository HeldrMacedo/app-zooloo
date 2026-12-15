// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import LancamentoScreen from '../../app/coleta/lancamento';
import { ColetaService } from '@/services/coletaService';
import { PrinterService } from '@/services/PrinterService';
import { router, useLocalSearchParams } from 'expo-router';
import { limparChavesPendentes } from '@/services/coletaChaves';
import { ApiError } from '@/services/apiClient';

jest.mock('@/services/coletaService', () => ({ ColetaService: { lancar: jest.fn() } }));
jest.mock('@/services/PrinterService', () => ({ PrinterService: { printReceipt: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) } }));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const recibo = {
  lancamento_id: 50,
  vendedor_id: 1,
  vendedor_nome: 'Maria',
  tipo: 'coleta',
  valor: 10.5,
  observacao: null,
  data_hora: '2026-11-29 18:00:00',
  coletor_id: 4,
  coletor_nome: 'João',
  saldo_atual: 89.5,
  repetido: false,
};

/** Botão do Alert mais recente. */
const apertar = (rotulo) =>
  act(() => {
    Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === rotulo).onPress();
  });

describe('LancamentoScreen (coleta)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await limparChavesPendentes();
    useLocalSearchParams.mockReturnValue({ vendedor_id: '1', nome: 'Maria', tipo_sugerido: 'coleta' });
    ColetaService.lancar.mockResolvedValue({ lancamentos: [recibo] });
    PrinterService.printReceipt.mockResolvedValue(true);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  // O envio termina num `finally` (libera o botão) depois do Alert que os testes esperam.
  afterEach(async () => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  });

  it('lança a coleta sugerida, imprime o recibo e volta', async () => {
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10,50');
    fireEvent.changeText(getByPlaceholderText('Observação (opcional)'), '  troco ');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(1));
    const [lote] = ColetaService.lancar.mock.calls[0];
    expect(lote).toEqual([
      { chave: expect.stringMatching(/^c-/), vendedor_id: 1, tipo: 'coleta', valor: 10.5, observacao: 'troco' },
    ]);
    await waitFor(() => expect(PrinterService.printReceipt).toHaveBeenCalled());
    expect(PrinterService.printReceipt.mock.calls[0][0].join('\n')).toContain('RECIBO DE COLETA');
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it('valor inválido não chama o backend', () => {
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), 'abc');
    fireEvent.press(getByText('Lançar'));
    expect(ColetaService.lancar).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Valor inválido', expect.any(String));
  });

  it('tipo contrário ao sugerido pede confirmação antes de lançar', async () => {
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.press(getByText('Pagamento'));
    fireEvent.changeText(getByPlaceholderText('0,00'), '5');
    fireEvent.press(getByText('Lançar'));

    expect(ColetaService.lancar).not.toHaveBeenCalled();
    expect(Alert.alert.mock.calls.at(-1)[1]).toBe(
      'O saldo indica que deveria ser feita uma Coleta. Confirma o lançamento de um Pagamento?',
    );
    apertar('Confirmar');
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalled());
    expect(ColetaService.lancar.mock.calls[0][0][0].tipo).toBe('pagamento');
  });

  it('sem tipo sugerido (saldo zerado) não pede confirmação', async () => {
    useLocalSearchParams.mockReturnValue({ vendedor_id: '1', nome: 'Maria', tipo_sugerido: '' });
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '5');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalled());
  });

  it('erro de rede: mostra o erro e o reenvio reusa a mesma chave', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new Error('Sem conexão'));
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [titulo, msg] = Alert.alert.mock.calls.at(-1);
    expect(titulo).toBe('Lançamento');
    expect(msg).toContain('Sem conexão');
    expect(msg).toContain('pode ter sido gravado');
    expect(router.back).not.toHaveBeenCalled();

    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const [a, b] = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(a).toBe(b);
  });

  it('mudou o valor depois da falha: usa outra chave', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new Error('Sem conexão'));
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());

    fireEvent.changeText(getByPlaceholderText('0,00'), '12');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const [a, b] = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(a).not.toBe(b);
  });

  it('voltar ao conteúdo original depois de mudar reusa a chave pendente', async () => {
    ColetaService.lancar.mockRejectedValue(new Error('Sem conexão'));
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    for (const [i, v] of ['10', '12', '10'].entries()) {
      fireEvent.changeText(getByPlaceholderText('0,00'), v);
      fireEvent.press(getByText('Lançar'));
      await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(i + 1));
    }
    const chaves = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(chaves[2]).toBe(chaves[0]);
    expect(chaves[1]).not.toBe(chaves[0]);
  });

  it('remontar a tela depois de falha reusa a chave (resposta pode ter se perdido)', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new Error('Sem conexão'));
    const primeira = render(<LancamentoScreen />);
    fireEvent.changeText(primeira.getByPlaceholderText('0,00'), '10');
    fireEvent.press(primeira.getByText('Lançar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    primeira.unmount();

    const segunda = render(<LancamentoScreen />);
    fireEvent.changeText(segunda.getByPlaceholderText('0,00'), '10');
    fireEvent.press(segunda.getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const [a, b] = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(a).toBe(b);
  });

  it('mostra o valor interpretado embaixo do campo', () => {
    const { getByPlaceholderText, getByText, queryByText } = render(<LancamentoScreen />);
    expect(queryByText(/Valor:/)).toBeNull();
    fireEvent.changeText(getByPlaceholderText('0,00'), '1.500');
    expect(getByText('Valor: R$ 1.500,00')).toBeTruthy();
  });

  it('falha na impressão avisa que o lançamento foi gravado e mantém o fluxo', async () => {
    PrinterService.printReceipt.mockResolvedValue(false);
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [titulo, msg] = Alert.alert.mock.calls.at(-1);
    expect(titulo).toBe('Lançamento registrado');
    expect(msg).toContain('Reimprima');
    apertar('OK');
    expect(router.back).toHaveBeenCalled();
  });

  it('dois toques seguidos lançam uma vez só', async () => {
    let liberar;
    ColetaService.lancar.mockReturnValue(new Promise((r) => (liberar = r)));
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(1));
    fireEvent.press(getByText('Lançar'));
    expect(ColetaService.lancar).toHaveBeenCalledTimes(1);
    liberar({ lancamentos: [recibo] });
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it('mudar só a observação depois da falha reusa a chave (o backend ignora a observação no reenvio)', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new ApiError(0, 'Tempo de conexão esgotado.'));
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());

    fireEvent.changeText(getByPlaceholderText('Observação (opcional)'), 'acrescentei depois');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const [a, b] = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(a).toBe(b);
  });

  it('recusa do servidor (422) libera a chave e não fala em "pode ter sido gravado"', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new ApiError(422, 'Ponto do lançamento 1 não encontrado na sua carteira'));
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith('Lançamento', 'Ponto do lançamento 1 não encontrado na sua carteira'),
    );

    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const [a, b] = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(a).not.toBe(b);
  });

  it('reenvio que o servidor reconhece (repetido) avisa que já estava registrado', async () => {
    ColetaService.lancar.mockResolvedValue({ lancamentos: [{ ...recibo, repetido: true }] });
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [titulo, msg] = Alert.alert.mock.calls.at(-1);
    expect(titulo).toBe('Já registrado');
    expect(msg).toContain('já estava registrado');
    expect(PrinterService.printReceipt).toHaveBeenCalled();
  });

  it('resposta sem recibo não mostra erro de JS: avisa que foi registrado', async () => {
    ColetaService.lancar.mockResolvedValue({ lancamentos: [] });
    const { getByText, getByPlaceholderText } = render(<LancamentoScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Lançamento registrado');
    expect(PrinterService.printReceipt).not.toHaveBeenCalled();
  });
});
