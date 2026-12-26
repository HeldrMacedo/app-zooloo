// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import PagarPremioScreen from '../../app/bilhete/pagar/[id]';
import { PremioService } from '@/services/premioService';
import { PrinterService } from '@/services/PrinterService';
import { ApiError } from '@/services/apiClient';

jest.mock('@/services/premioService', () => ({
  PremioService: { situacao: jest.fn(), pagar: jest.fn() },
}));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: { imprimir: jest.fn(), colunasDoBackend: jest.fn(() => Promise.resolve(32)) },
}));
jest.mock('@/services/apiClient', () => {
  class ApiError extends Error {
    constructor(httpStatus, message) {
      super(message);
      this.httpStatus = httpStatus;
    }
  }
  return {
    ApiError,
    podeTerSidoGravado: (e) => !(e instanceof ApiError && e.httpStatus >= 400 && e.httpStatus < 500),
  };
});
const mockAuth = { permissoes: null };
jest.mock('@/context/AuthContext', () => ({ useAuth: () => mockAuth }));

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ id: '10' })),
}));
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const item = (over = {}) => ({
  jb_sorteio_id: 1,
  data_sorteio: '2026-12-03',
  extracao_descricao: 'PB10:40',
  modalidade_apresentacao: 'Milhar',
  palpites: ['1234'],
  sorteado_colocacao: '1',
  sorteado_valor: 4000,
  pago: 'N',
  pago_em: null,
  prazo_ate: '2027-03-03',
  expirado: false,
  ...over,
});

const situacao = (over = {}) => ({
  jb_id: 10,
  bilhete_numero: 42,
  string_autorizacao: 'ABC123',
  cancelado: 'N',
  itens: [item()],
  total_a_pagar: 4000,
  pode_pagar: true,
  motivo: null,
  versao_pagamento: 'v-4000',
  ...over,
});

const comprovante = (over = {}) => ({
  jb_id: 10,
  bilhete_numero: 42,
  string_autorizacao: 'ABC123',
  vendedor_nome: 'Maria',
  itens: [item()],
  total_pago: 4000,
  pago_em: '2026-12-04 10:05:33',
  reenvio: false,
  ...over,
});

/** Aperta "Pagar" no Alert de confirmação. */
const confirmarNoAlert = () => {
  const botoes = Alert.alert.mock.calls.at(-1)[2];
  return act(async () => botoes.find((b) => b.text === 'Pagar').onPress());
};

const imprimirDeNovo = async (findByText) => {
  const botao = await findByText('Imprimir novamente');
  await act(async () => {
    fireEvent.press(botao);
  });
};

describe('tela de pagamento de prêmio', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.permissoes = null;
    PremioService.situacao.mockResolvedValue(situacao());
    PremioService.pagar.mockResolvedValue(comprovante());
    PrinterService.imprimir.mockResolvedValue({ ok: true });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('mostra itens e total vindos do backend', async () => {
    const { findByText, getAllByText } = render(<PagarPremioScreen />);
    expect(await findByText('Confirmar pagamento')).toBeTruthy();
    expect(getAllByText(/R\$ 4\.000,00/).length).toBeGreaterThan(0);
    expect(PremioService.situacao).toHaveBeenCalledWith(10);
  });

  it('bloqueado mostra o motivo e não oferece pagamento', async () => {
    PremioService.situacao.mockResolvedValue(
      situacao({ pode_pagar: false, motivo: 'Prazo de pagamento expirado em 03/03/2027', total_a_pagar: 0 }),
    );
    const { findByText, queryByText } = render(<PagarPremioScreen />);
    expect(await findByText('Prazo de pagamento expirado em 03/03/2027')).toBeTruthy();
    expect(queryByText('Confirmar pagamento')).toBeNull();
  });

  it('item de sorteio aberto aparece aguardando, não como a pagar', async () => {
    PremioService.situacao.mockResolvedValue(
      situacao({ itens: [item(), item({ jb_sorteio_id: 2, aguarda_encerramento: true })] }),
    );
    const { findByText, getAllByText } = render(<PagarPremioScreen />);
    expect(await findByText('AGUARDANDO ENCERRAMENTO')).toBeTruthy();
    expect(getAllByText('A PAGAR')).toHaveLength(1);
  });

  it('sem permissão no backend mostra o motivo que ele mandou', async () => {
    PremioService.situacao.mockResolvedValue(
      situacao({ pode_pagar: false, motivo: 'Pagamento bloqueado pela banca' }),
    );
    mockAuth.permissoes = { pode_pagar: 'N' };
    const { findByText, queryByText } = render(<PagarPremioScreen />);
    expect(await findByText('Pagamento bloqueado pela banca')).toBeTruthy();
    expect(queryByText('Vendedor sem permissão para pagar prêmios')).toBeNull();
    expect(queryByText('Confirmar pagamento')).toBeNull();
  });

  it('pode_pagar = N nas permissões esconde Confirmar e diz por quê', async () => {
    mockAuth.permissoes = { pode_pagar: 'N' };
    const { findByText, queryByText } = render(<PagarPremioScreen />);
    expect(await findByText('Vendedor sem permissão para pagar prêmios')).toBeTruthy();
    expect(queryByText('Confirmar pagamento')).toBeNull();
  });

  it('paga, imprime e mostra o comprovante', async () => {
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    expect(PremioService.pagar).toHaveBeenCalledWith(10, expect.stringMatching(/^p-[A-Za-z0-9-]{6,62}$/), 'v-4000');
    expect(await findByText('ZOOLOO - PAGAMENTO DE PRÊMIO')).toBeTruthy();
    expect(PrinterService.imprimir).toHaveBeenCalledWith(
      expect.arrayContaining(['ZOOLOO - PAGAMENTO DE PRÊMIO', '-'.repeat(32)]),
    );
  });

  it('retry após erro de rede reutiliza a mesma chave e a mesma versão', async () => {
    PremioService.pagar.mockRejectedValueOnce(new Error('Sem conexão'));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    const [primeira, segunda] = PremioService.pagar.mock.calls;
    expect(segunda[1]).toBe(primeira[1]);
    expect(segunda[2]).toBe('v-4000');
  });

  it('prêmio alterado: recarrega, mostra o novo total, não repaga sozinho e usa nova chave e versão', async () => {
    PremioService.situacao
      .mockResolvedValueOnce(situacao())
      .mockResolvedValueOnce(situacao({ total_a_pagar: 6000, versao_pagamento: 'v-6000' }));
    PremioService.pagar.mockRejectedValueOnce(new ApiError(422, 'Prêmio alterado, consulte novamente'));
    const { findByText, findAllByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    expect(Alert.alert).toHaveBeenCalledWith('Pagamento', 'Prêmio alterado, consulte novamente');
    expect((await findAllByText(/R\$ 6\.000,00/)).length).toBeGreaterThan(0);
    expect(PremioService.pagar).toHaveBeenCalledTimes(1);

    // Só um novo toque explícito paga, com o valor e a versão novos.
    fireEvent.press(await findByText('Confirmar pagamento'));
    expect(Alert.alert.mock.calls.at(-1)[1]).toContain('6.000,00');
    await confirmarNoAlert();
    const [antiga, nova] = PremioService.pagar.mock.calls;
    expect(antiga[2]).toBe('v-4000');
    expect(nova[2]).toBe('v-6000');
    expect(nova[1]).not.toBe(antiga[1]);
  });

  it('confirmação de antes da recusa não paga com a chave nova: só o novo toque', async () => {
    PremioService.situacao
      .mockResolvedValueOnce(situacao())
      .mockResolvedValueOnce(situacao({ total_a_pagar: 6000, versao_pagamento: 'v-6000' }));
    PremioService.pagar.mockRejectedValueOnce(new ApiError(422, 'Prêmio alterado, consulte novamente'));
    const { findByText } = render(<PagarPremioScreen />);
    // Dois toques em Confirmar deixam dois diálogos de confirmação da MESMA consulta (R$ 4.000).
    fireEvent.press(await findByText('Confirmar pagamento'));
    const primeiro = Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === 'Pagar');
    fireEvent.press(await findByText('Confirmar pagamento'));
    const segundo = Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === 'Pagar');

    await act(async () => primeiro.onPress());
    await waitFor(() => expect(PremioService.situacao).toHaveBeenCalledTimes(2));
    await act(async () => segundo.onPress());

    expect(PremioService.pagar).toHaveBeenCalledTimes(1);
  });

  it('sem versão_pagamento na consulta não paga: avisa e recarrega', async () => {
    PremioService.situacao.mockResolvedValue(situacao({ versao_pagamento: null }));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));

    expect(PremioService.pagar).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Pagamento', expect.stringContaining('Consulte novamente'));
    await waitFor(() => expect(PremioService.situacao).toHaveBeenCalledTimes(2));
  });

  it('reenvio devolve o comprovante original e avisa que já estava registrado', async () => {
    PremioService.pagar.mockResolvedValueOnce(comprovante({ reenvio: true, total_pago: 4000 }));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();
    expect(await findByText('Pagamento já estava registrado.')).toBeTruthy();
  });

  it('recusa do backend (4xx) mostra a mensagem e recarrega a situação', async () => {
    PremioService.pagar.mockRejectedValueOnce(new ApiError(422, 'Prêmio já pago em 04/12/2026 10:05'));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    await waitFor(() => expect(PremioService.situacao).toHaveBeenCalledTimes(2));
    expect(Alert.alert).toHaveBeenCalledWith('Pagamento', 'Prêmio já pago em 04/12/2026 10:05');
  });

  it('toque duplo no Pagar faz uma chamada só', async () => {
    let resolver;
    PremioService.pagar.mockReturnValue(new Promise((r) => (resolver = r)));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    const pagar = Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === 'Pagar');
    await act(async () => {
      pagar.onPress();
      pagar.onPress();
      resolver(comprovante());
    });
    expect(PremioService.pagar).toHaveBeenCalledTimes(1);
  });

  it('impressora ausente só avisa: o pagamento fica registrado', async () => {
    PrinterService.imprimir.mockResolvedValue({ ok: false, mensagem: 'Nenhuma impressora disponível.' });
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();

    expect(await findByText('Imprimir novamente')).toBeTruthy();
    expect(Alert.alert).toHaveBeenCalledWith('Impressão', 'Nenhuma impressora disponível.');
  });

  it('reimpressão sai com a marca de 2ª via; a primeira não', async () => {
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();
    await imprimirDeNovo(findByText);

    const [original, segunda] = PrinterService.imprimir.mock.calls.map((c) => c[0]);
    expect(original).not.toContain('*** 2ª VIA ***');
    expect(segunda).toContain('*** 2ª VIA ***');
  });

  it('com a impressão automática em curso, Imprimir novamente não imprime outra via', async () => {
    let terminar;
    PrinterService.imprimir.mockReturnValueOnce(new Promise((r) => (terminar = r)));
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    const pagar = Alert.alert.mock.calls.at(-1)[2].find((b) => b.text === 'Pagar');
    await act(async () => {
      pagar.onPress();
    });
    await imprimirDeNovo(findByText);
    expect(PrinterService.imprimir).toHaveBeenCalledTimes(1);

    await act(async () => terminar({ ok: true }));
    await imprimirDeNovo(findByText);
    expect(PrinterService.imprimir).toHaveBeenCalledTimes(2);
    expect(PrinterService.imprimir.mock.calls[1][0]).toContain('*** 2ª VIA ***');
  });

  it('se a via original não saiu, a próxima impressão ainda é a original', async () => {
    PrinterService.imprimir.mockResolvedValueOnce({ ok: false, mensagem: 'Impressora sem papel.' });
    const { findByText } = render(<PagarPremioScreen />);
    fireEvent.press(await findByText('Confirmar pagamento'));
    await confirmarNoAlert();
    await imprimirDeNovo(findByText);
    await imprimirDeNovo(findByText);

    const marcadas = PrinterService.imprimir.mock.calls.map((c) => c[0].includes('*** 2ª VIA ***'));
    expect(marcadas).toEqual([false, false, true]);
  });
});
