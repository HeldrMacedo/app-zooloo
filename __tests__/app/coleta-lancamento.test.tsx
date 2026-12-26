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

jest.mock('@/services/coletaService', () => ({ ColetaService: { lancar: jest.fn(), saldos: jest.fn() } }));
jest.mock('@/services/PrinterService', () => ({
  MSG_FALHA_IMPRESSAO: 'Falha ao imprimir.',
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));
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

const pontos = [
  { vendedor_id: 1, nome: 'Maria', tipo_sugerido: 'coleta' },
  { vendedor_id: 2, nome: 'José', tipo_sugerido: 'pagamento' },
];

/** Abre a tela e espera o ponto carregar (o nome vem do servidor, não da URL). */
const abrir = async () => {
  const tela = render(<LancamentoScreen />);
  await tela.findByPlaceholderText('0,00');
  return tela;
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
    useLocalSearchParams.mockReturnValue({ vendedor_id: '1' });
    ColetaService.saldos.mockResolvedValue({ pontos });
    ColetaService.lancar.mockResolvedValue({ lancamentos: [recibo] });
    PrinterService.imprimir.mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  // O envio termina num `finally` (libera o botão) depois do Alert que os testes esperam.
  afterEach(async () => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  });

  it('lança a coleta sugerida, imprime o recibo e volta', async () => {
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '10,50');
    fireEvent.changeText(getByPlaceholderText('Observação (opcional)'), '  troco ');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(1));
    const [lote] = ColetaService.lancar.mock.calls[0];
    expect(lote).toEqual([
      { chave: expect.stringMatching(/^c-/), vendedor_id: 1, tipo: 'coleta', valor: 10.5, observacao: 'troco' },
    ]);
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalled());
    expect(PrinterService.imprimir.mock.calls[0][0].join('\n')).toContain('RECIBO DE COLETA');
    await waitFor(() => expect(router.back).toHaveBeenCalled());
  });

  it('nome e tipo da URL são ignorados: valem os do ponto que vai receber o lançamento (A59)', async () => {
    useLocalSearchParams.mockReturnValue({ vendedor_id: '2', nome: 'Maria', tipo_sugerido: 'coleta' });
    const { getByText, queryByText, getByPlaceholderText } = await abrir();
    expect(getByText('José')).toBeTruthy();
    expect(queryByText('Maria')).toBeNull();

    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalled());
    expect(ColetaService.lancar.mock.calls[0][0][0]).toMatchObject({ vendedor_id: 2, tipo: 'pagamento' });
  });

  it('link para outro ponto com a tela aberta troca o ponto e zera o formulário', async () => {
    const tela = await abrir();
    fireEvent.changeText(tela.getByPlaceholderText('0,00'), '10');
    useLocalSearchParams.mockReturnValue({ vendedor_id: '2' });
    tela.rerender(<LancamentoScreen />);
    await tela.findByText('José');
    expect(tela.queryByText('Maria')).toBeNull();
    expect(tela.getByPlaceholderText('0,00').props.value).toBe('');
  });

  it('troca de ponto com lançamento em voo: a resposta avisa, mas não fecha a tela do outro ponto', async () => {
    let liberar;
    ColetaService.lancar.mockReturnValue(new Promise((r) => (liberar = r)));
    PrinterService.imprimir.mockResolvedValue({ ok: false, motivo: 'sem-papel', mensagem: 'Impressora sem papel.' });
    const tela = await abrir();
    fireEvent.changeText(tela.getByPlaceholderText('0,00'), '10');
    fireEvent.press(tela.getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(1));

    useLocalSearchParams.mockReturnValue({ vendedor_id: '2' });
    tela.rerender(<LancamentoScreen />);
    await tela.findByText('José');
    await act(async () => liberar({ lancamentos: [recibo] }));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Lançamento registrado', expect.any(String), expect.anything()));
    apertar('OK');
    expect(router.back).not.toHaveBeenCalled();
    expect(tela.getByText('José')).toBeTruthy();
  });

  it('resposta atrasada do ponto anterior não troca o ponto da tela', async () => {
    let liberar;
    ColetaService.saldos.mockReturnValueOnce(new Promise((r) => (liberar = r)));
    const tela = render(<LancamentoScreen />);
    useLocalSearchParams.mockReturnValue({ vendedor_id: '2' });
    tela.rerender(<LancamentoScreen />);
    await tela.findByText('José');
    await act(async () => liberar({ pontos }));
    expect(tela.getByText('José')).toBeTruthy();
    expect(tela.queryByText('Maria')).toBeNull();
  });

  it.each([['99'], ['abc'], [undefined]])('ponto %s fora da carteira: avisa e não deixa lançar', async (vendedor_id) => {
    useLocalSearchParams.mockReturnValue({ vendedor_id, nome: 'Maria' });
    const { findByText, queryByText } = render(<LancamentoScreen />);
    await findByText('Ponto não encontrado na sua carteira.');
    expect(queryByText('Lançar')).toBeNull();
    expect(queryByText('Maria')).toBeNull();
  });

  it('falha ao carregar o ponto mostra o erro e tenta de novo', async () => {
    ColetaService.saldos.mockRejectedValueOnce(new Error('Sem conexão'));
    const { findByText, getByText, queryByText } = render(<LancamentoScreen />);
    await findByText('Sem conexão');
    expect(queryByText('Lançar')).toBeNull();
    fireEvent.press(getByText('Tentar novamente'));
    await findByText('Maria');
  });

  it('valor inválido não chama o backend', async () => {
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), 'abc');
    fireEvent.press(getByText('Lançar'));
    expect(ColetaService.lancar).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Valor inválido', expect.any(String));
  });

  it('tipo contrário ao sugerido pede confirmação antes de lançar', async () => {
    const { getByText, getByPlaceholderText } = await abrir();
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
    ColetaService.saldos.mockResolvedValue({ pontos: [{ ...pontos[0], tipo_sugerido: null }] });
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '5');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalled());
  });

  it('erro de rede: mostra o erro e o reenvio reusa a mesma chave', async () => {
    ColetaService.lancar.mockRejectedValueOnce(new Error('Sem conexão'));
    const { getByText, getByPlaceholderText } = await abrir();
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
    const { getByText, getByPlaceholderText } = await abrir();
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
    const { getByText, getByPlaceholderText } = await abrir();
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
    const primeira = await abrir();
    fireEvent.changeText(primeira.getByPlaceholderText('0,00'), '10');
    fireEvent.press(primeira.getByText('Lançar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    primeira.unmount();

    const segunda = await abrir();
    fireEvent.changeText(segunda.getByPlaceholderText('0,00'), '10');
    fireEvent.press(segunda.getByText('Lançar'));
    await waitFor(() => expect(ColetaService.lancar).toHaveBeenCalledTimes(2));
    const [a, b] = ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    expect(a).toBe(b);
  });

  it('mostra o valor interpretado embaixo do campo', async () => {
    const { getByPlaceholderText, getByText, queryByText } = await abrir();
    expect(queryByText(/Valor:/)).toBeNull();
    fireEvent.changeText(getByPlaceholderText('0,00'), '1.500');
    expect(getByText('Valor: R$ 1.500,00')).toBeTruthy();
  });

  it('falha na impressão avisa que o lançamento foi gravado e mantém o fluxo', async () => {
    PrinterService.imprimir.mockResolvedValue({ ok: false, motivo: 'sem-papel', mensagem: 'Impressora sem papel.' });
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [titulo, msg] = Alert.alert.mock.calls.at(-1);
    expect(titulo).toBe('Lançamento registrado');
    expect(msg).toContain('Impressora sem papel.');
    expect(msg).toContain('Reimprima');
    apertar('OK');
    expect(router.back).toHaveBeenCalled();
  });

  it('dois toques seguidos lançam uma vez só', async () => {
    let liberar;
    ColetaService.lancar.mockReturnValue(new Promise((r) => (liberar = r)));
    const { getByText, getByPlaceholderText } = await abrir();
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
    const { getByText, getByPlaceholderText } = await abrir();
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
    const { getByText, getByPlaceholderText } = await abrir();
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
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [titulo, msg] = Alert.alert.mock.calls.at(-1);
    expect(titulo).toBe('Já registrado');
    expect(msg).toContain('já estava registrado');
    expect(PrinterService.imprimir).toHaveBeenCalled();
  });

  it('resposta sem recibo não mostra erro de JS: avisa que foi registrado', async () => {
    ColetaService.lancar.mockResolvedValue({ lancamentos: [] });
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Lançamento registrado');
    expect(PrinterService.imprimir).not.toHaveBeenCalled();
  });

  describe('confirmação do tipo contrário (A50)', () => {
    const abrirDialogo = async () => {
      const tela = await abrir();
      fireEvent.press(tela.getByText('Pagamento'));
      fireEvent.changeText(tela.getByPlaceholderText('0,00'), '5');
      fireEvent.press(tela.getByText('Lançar'));
      return tela;
    };

    it('dois toques abrem um diálogo só e lançam uma vez', async () => {
      const tela = await abrirDialogo();
      fireEvent.press(tela.getByText('Lançar'));
      expect(Alert.alert).toHaveBeenCalledTimes(1);
      apertar('Confirmar');
      await waitFor(() => expect(router.back).toHaveBeenCalled());
      expect(ColetaService.lancar).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['cancelar', () => apertar('Cancelar')],
      ['dispensar (voltar do Android)', () => act(() => Alert.alert.mock.calls.at(-1)[3].onDismiss())],
    ])('%s libera para tentar de novo', async (_nome, sair) => {
      const tela = await abrirDialogo();
      await act(async () => sair());
      expect(ColetaService.lancar).not.toHaveBeenCalled();
      fireEvent.press(tela.getByText('Lançar'));
      expect(Alert.alert).toHaveBeenCalledTimes(2);
    });
  });

  it('toque durante o fechamento da tela, depois de gravar, não lança de novo', async () => {
    const { getByText, getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '10');
    fireEvent.press(getByText('Lançar'));
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    await act(async () => {});
    fireEvent.press(getByText('Lançar'));
    await act(async () => {});
    expect(ColetaService.lancar).toHaveBeenCalledTimes(1);
  });

  describe('chave pendente e recusa no reenvio (A55)', () => {
    const reenviar = async (recusa) => {
      ColetaService.lancar
        .mockRejectedValueOnce(new ApiError(0, 'Tempo de conexão esgotado.'))
        .mockRejectedValueOnce(new ApiError(422, recusa));
      const { getByText, getByPlaceholderText } = await abrir();
      fireEvent.changeText(getByPlaceholderText('0,00'), '10');
      for (let i = 0; i < 3; i += 1) {
        fireEvent.press(getByText('Lançar'));
        await act(async () => {
          await new Promise((r) => setTimeout(r, 0));
        });
      }
      return ColetaService.lancar.mock.calls.map((c) => c[0][0].chave);
    };

    it('recusa que não fala do lançamento mantém a chave: ele pode estar gravado', async () => {
      const [a, b, c] = await reenviar('Acesso restrito ao coletor.');
      expect([b, c]).toEqual([a, a]);
    });

    it('recusa do próprio lançamento (já excluído) libera a chave', async () => {
      const [a, b, c] = await reenviar('O lançamento 1 já foi registrado e depois excluído; confira em Lançamentos do dia');
      expect(b).toBe(a);
      expect(c).not.toBe(a);
    });
  });
});
