// @ts-nocheck
// ADR-004: a estimativa fica no Preview; tela do pule e impressão usam só a resposta do servidor.
// Aqui só a rede e a impressora são dublês: serviço de venda, pendência e pule são os de verdade.
import { act, configure, fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React from 'react';
import { Alert } from 'react-native';
import PreviewScreen from '../../app/aposta/preview';
import { PrinterService } from '@/services/PrinterService';
import { ApiError, apiCall } from '@/services/apiClient';

configure({ asyncUtilTimeout: 15000 });

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  apiCall: jest.fn(),
}));
jest.mock('@/services/vendedorAtual', () => ({ vendedorAtual: jest.fn(async () => 3) }));
jest.mock('@/services/PrinterService', () => ({
  PrinterService: { imprimir: jest.fn(async () => ({ ok: true })), colunasDoBackend: jest.fn(async () => 32) },
}));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ terminal: { terminal_id: 7 } }) }));
jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: () => ({ verificar: jest.fn() }) }));

const mockCarrinho = {
  itens: [] as any[],
  adicionarItens: jest.fn(),
  removerItem: jest.fn(),
  restaurarItens: jest.fn(() => true),
  getTotalEstimado: () => mockCarrinho.itens.reduce((t, i) => t + i.total_item, 0),
  capturarSessao: () => () => true,
};
jest.mock('@/context/CarrinhoContext', () => ({
  ...jest.requireActual('@/context/CarrinhoContext'),
  useCarrinho: () => {
    const [ratearExtracoes, setRatearExtracoes] = require('react').useState(false);
    return { ...mockCarrinho, ratearExtracoes, setRatearExtracoes };
  },
}));

const DATA = '2099-11-15';
const EXTRACOES = [11, 12, 13].map((id) => ({
  sorteio_id: id, extracao_id: id, descricao: `EXT ${id}`, descricao_mobile: `EXT ${id}`, hora_limite: '23:00:00',
}));

// R$ 10 rateados em 3 extrações: a tela estima R$ 10,00; o servidor arredonda cada item (3 × R$ 3,33).
const BILHETE = {
  jb_id: 5,
  bilhete_numero: 12,
  string_autorizacao: 'AB12CD34',
  data_hora: '2099-11-15 10:30:00',
  total_bilhete: 9.99,
  sorteios: EXTRACOES.map((e, i) => ({
    jb_sorteio_id: i + 1, sorteio_id: e.sorteio_id, sorteio_numero: i + 1, data_sorteio: DATA,
    extracao_descricao: e.descricao, modalidade_id: 2, modalidade_apresentacao: 'MILHAR', modalidade_sigla: 'M',
    palpites: ['1234'], colocao_inicial: 1, colocao_final: 1, valor_palpites: 3.33, total_sorteio: 3.33,
  })),
};

let registrar: () => Promise<unknown>;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockCarrinho.itens = [{
    id_interno: 'a1',
    modalidade: { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4 },
    palpites: ['1234'],
    colocacao_inicial: 1,
    colocacao_final: 1,
    valor_palpite: 10,
    // Oposto do rateio entre extrações, ligado no teste: um não pode vazar para o outro.
    bitT_rateado: false,
    total_item: 10,
  }];
  (apiCall as jest.Mock).mockImplementation(async ({ method }) => {
    if (method === 'datas') return [DATA];
    if (method === 'abertos') return EXTRACOES;
    // Total diferente do registrar: o comprovante não pode sair da pré-validação.
    if (method === 'validar') return { valido: true, total_bilhete: 9.98, erro_geral: null, erros: [] };
    if (method === 'meios') return { meios: [{ codigo: 'DINHEIRO', descricao: 'Dinheiro', valor_minimo: null }] };
    if (method === 'registrar') return registrar();
    throw new Error(`chamada inesperada: ${method}`);
  });
  // Confirma o diálogo do total; os outros avisos só ficam registrados.
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => {
    botoes?.find((b) => b.text === 'Enviar')?.onPress?.();
  });
});

async function confirmarRateadoEmTres() {
  const tela = render(<PreviewScreen />);
  await tela.findByText('Extração EXT 11');
  fireEvent.press(tela.getByTestId('extracao-12'));
  fireEvent.press(tela.getByTestId('extracao-13'));
  fireEvent(tela.getByTestId('ratear-switch'), 'valueChange', true);
  expect(tela.getByTestId('total-bilhete')).toHaveTextContent('R$ 10,00');
  await act(async () => {
    fireEvent.press(tela.getByTestId('confirmar-aposta'));
  });
  return tela;
}

describe('valor oficial × estimativa (ADR-004)', () => {
  it('estimativa de R$ 10,00 e resposta de R$ 9,99: tela e impressão mostram só a resposta', async () => {
    registrar = async () => BILHETE;
    const tela = await confirmarRateadoEmTres();

    await tela.findByTestId('comprovante-ticket');
    expect(tela.getByText('R$ 9,99')).toBeTruthy();
    expect(tela.getAllByText('R$ 3,33')).toHaveLength(3);
    expect(tela.queryByText(/10,00|9,98/)).toBeNull();

    await act(async () => {
      fireEvent.press(tela.getByText(/imprimir/i));
    });
    await waitFor(() => expect(PrinterService.imprimir).toHaveBeenCalled());
    const linhas = (PrinterService.imprimir as jest.Mock).mock.calls[0][0];
    expect(linhas[linhas.indexOf('Total:') + 1]).toBe('R$ 9,99');
    expect(linhas.join('\n').match(/3,33/g)).toHaveLength(3);
    expect(linhas.join('\n')).not.toMatch(/10,00|9,98/);
  });

  it('o rateio leva o valor digitado e as extrações, sem dividir no app, e não leva total, prêmio nem comissão', async () => {
    registrar = async () => BILHETE;
    await confirmarRateadoEmTres();

    const envio = (apiCall as jest.Mock).mock.calls.map(([c]) => c).find((c) => c.method === 'registrar');
    expect(Object.keys(envio.data).sort()).toEqual(['chave_idempotencia', 'jogos', 'meio_pagamento', 'terminal_id', 'vendedor_esperado']);
    // toEqual recusa campo a mais: total, prêmio ou comissão no jogo quebra o teste.
    expect(envio.data.jogos).toEqual([
      {
        ratear_sorteios: [11, 12, 13],
        modalidade_id: 2,
        palpites: ['1234'],
        colocacao_inicial: 1,
        colocacao_final: 1,
        valor_palpite: 10,
        rateado: false,
      },
    ]);
  });

  it('recusa do registrar depois de pré-validação positiva: mostra o motivo e não emite comprovante', async () => {
    const motivo = 'Valor R$ 10,00 excede o limite de R$ 5,00 para esta modalidade';
    registrar = async () => {
      throw new ApiError(422, motivo);
    };
    const tela = await confirmarRateadoEmTres();

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', motivo));
    expect(tela.queryByTestId('comprovante-ticket')).toBeNull();
    expect(PrinterService.imprimir).not.toHaveBeenCalled();
    expect(mockCarrinho.removerItem).not.toHaveBeenCalled();
  });
});
