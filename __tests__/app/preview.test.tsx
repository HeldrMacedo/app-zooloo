// @ts-nocheck
import { act, configure, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Modal, StyleSheet } from 'react-native';
import { coresEscuras } from '@/assets/styles/cores';
import PreviewScreen from '@/app/aposta/preview';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ApostaService } from '@/services/apostaService';
import { BilheteService } from '@/services/bilheteService';
import { PagamentoService } from '@/services/pagamentoService';
import AuthService from '@/services/auth';
import { carregarVendaPendente, codigosIlegiveis, limparVendaPendente } from '@/services/vendaPendente';

const HOJE = '2026-11-15';

// a primeira renderização da tela (carga dos módulos, cache frio do Jest) pode levar mais de 5 s
configure({ asyncUtilTimeout: 15000 });

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissAll: jest.fn() },
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props: { name: string }) => React.createElement(Text, null, props.name) };
});

// data do relógio do aparelho; alguns testes simulam o relógio adiantado
let mockHojeAparelho = '2026-11-15';
jest.mock('@/utils/apostaHelpers', () => ({
  ...jest.requireActual('@/utils/apostaHelpers'),
  getHojeLocalDate: () => mockHojeAparelho,
}));

jest.mock('@/services/apostaService', () => ({
  ApostaService: {
    listarDatasSorteio: jest.fn(),
    listarExtracoes: jest.fn(),
    validarBilhete: jest.fn(),
    iniciarVenda: jest.fn(),
    enviarVenda: jest.fn(),
    resolverPendente: jest.fn(),
    conciliarVendaAntiga: jest.fn(),
    modoResultadoInstantaneo: jest.fn(() => 'N'),
  },
}));

jest.mock('@/services/bilheteService', () => ({ BilheteService: { itensParaRepetir: jest.fn(), detalhe: jest.fn() } }));

jest.mock('@/services/pagamentoService', () => ({ PagamentoService: { listarMeios: jest.fn(), consultarPix: jest.fn() } }));

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));

jest.mock('@/services/vendaPendente', () => ({
  carregarVendaPendente: jest.fn(),
  codigosIlegiveis: jest.fn(),
  limparVendaPendente: jest.fn(async () => {}),
}));

jest.mock('@/services/auth', () => ({
  __esModule: true,
  default: { getStoredTerminal: jest.fn() },
}));

const mockCarrinho = {
  itens: [] as any[],
  adicionarItens: jest.fn(),
  removerItem: jest.fn(),
  limparCarrinho: jest.fn(),
  restaurarItens: jest.fn(),
  getTotalEstimado: jest.fn(() => 10),
  capturarSessao: jest.fn(),
};
jest.mock('@/context/CarrinhoContext', () => ({
  ...jest.requireActual('@/context/CarrinhoContext'),
  useCarrinho: () => {
    const [ratearExtracoes, setRatearExtracoes] = require('react').useState(false);
    return { ...mockCarrinho, ratearExtracoes, setRatearExtracoes };
  },
}));

const mockAuth = { terminal: { terminal_id: 7 } as any };
jest.mock('@/context/AuthContext', () => ({ useAuth: () => mockAuth }));

const mockAppVersao = { verificar: jest.fn() };
jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: () => mockAppVersao }));

jest.mock('@/components/PuleTermica', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ data, onFechar, onRepetir, onConsultarResultado }: any) =>
    React.createElement(
      React.Fragment,
      null,
      React.createElement(
        TouchableOpacity,
        { testID: 'pule', onPress: onFechar },
        React.createElement(Text, null, `PULE ${data.jb_id}`),
      ),
      onRepetir
        ? React.createElement(TouchableOpacity, { testID: 'pule-repetir', onPress: onRepetir })
        : null,
      React.createElement(TouchableOpacity, { testID: 'pule-consultar', onPress: onConsultarResultado }),
    );
});

jest.mock('@/components/revelacao/RevelacaoInstantanea', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ roteiro, modo, onConcluir }: any) =>
    React.createElement(
      TouchableOpacity,
      { testID: 'revelacao', onPress: onConcluir },
      React.createElement(Text, null, `REVELACAO ${modo} ${roteiro.itens.length}`),
    );
});

jest.mock('@/components/aposta/SeletorDataSorteio', () => {
  const React = require('react');
  const { Text, TouchableOpacity, View } = require('react-native');
  return (props: any) =>
    props.visible
      ? React.createElement(
          View,
          { testID: 'seletor-mock' },
          React.createElement(Text, { testID: 'seletor-props' }, JSON.stringify({
            datas: props.datasDisponiveis,
            selecionada: props.dataSelecionada,
            hoje: props.hoje,
          })),
          ...props.datasDisponiveis.map((d: string) =>
            React.createElement(TouchableOpacity, { key: d, testID: `escolher-${d}`, onPress: () => props.onSelecionar(d) },
              React.createElement(Text, null, d)),
          ),
          React.createElement(TouchableOpacity, { testID: 'seletor-fechar', onPress: props.onFechar },
            React.createElement(Text, null, 'fechar')),
        )
      : null;
});

const ITEM = {
  id_interno: 'a1',
  modalidade: { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4 },
  palpites: ['1234'],
  colocacao_inicial: 1,
  colocacao_final: 1,
  valor_palpite: 10,
  bitT_rateado: true,
  total_item: 10,
};

const EXT_A = { sorteio_id: 11, extracao_id: 1, descricao: 'PT 10:40', descricao_mobile: 'PT', hora_limite: '10:25:00' };
const EXT_B = { sorteio_id: 12, extracao_id: 2, descricao: '', descricao_mobile: 'CM', hora_limite: '22:45:00' };

const svc = ApostaService as jest.Mocked<typeof ApostaService>;

const DINHEIRO = { codigo: 'DINHEIRO', descricao: 'Dinheiro', valor_minimo: null };
const PIX = { codigo: 'PIX', descricao: 'Pix', valor_minimo: 1 };

function renderPreview() {
  return render(<PreviewScreen />);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockHojeAparelho = HOJE;
  mockCarrinho.itens = [ITEM];
  mockCarrinho.getTotalEstimado.mockReturnValue(10);
  mockAuth.terminal = { terminal_id: 7 };
  mockCarrinho.capturarSessao.mockReturnValue(() => true);
  (carregarVendaPendente as jest.Mock).mockResolvedValue(null);
  (codigosIlegiveis as jest.Mock).mockResolvedValue([]);
  svc.conciliarVendaAntiga.mockResolvedValue({ status: 'sem-registro' });
  svc.listarDatasSorteio.mockResolvedValue([HOJE, '2026-11-17']);
  svc.listarExtracoes.mockResolvedValue([EXT_A, EXT_B]);
  svc.validarBilhete.mockResolvedValue(null);
  PagamentoService.listarMeios.mockResolvedValue([DINHEIRO]);
  svc.modoResultadoInstantaneo.mockReturnValue('N');
  // O vendedor confirma o total; os testes do diálogo trocam esta resposta.
  jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _texto, botoes) => {
    botoes?.find((b) => b.text === 'Enviar')?.onPress?.();
  });
});

describe('PreviewScreen — tema', () => {
  it('no escuro o carrinho segue a paleta e o total fica em laranja', async () => {
    useColorScheme.mockReturnValue('dark');
    const { findByText, getByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    const cor = (no) => StyleSheet.flatten(no.props.style).color;
    expect(cor(getByText('Revisar Apostas'))).toBe(coresEscuras.texto);
    expect(cor(getByTestId('total-bilhete'))).toBe(coresEscuras.destaque);
    useColorScheme.mockReturnValue('light');
  });
});

describe('PreviewScreen — data do sorteio', () => {
  it('ao abrir busca datas e carrega extrações de hoje quando hoje está disponível', async () => {
    const { findByText, getByTestId } = renderPreview();
    expect(await findByText('Extração PT 10:40')).toBeTruthy();
    expect(svc.listarExtracoes).toHaveBeenCalledWith(HOJE, 1);
    expect(getByTestId('botao-data-sorteio')).toHaveTextContent('15/11/2026', { exact: false });
  });

  it('sem hoje disponível usa a primeira data futura', async () => {
    svc.listarDatasSorteio.mockResolvedValue(['2026-11-20', '2026-11-18', '2026-11-20']);
    const { findByText } = renderPreview();
    await findByText('Extração PT 10:40');
    expect(svc.listarExtracoes).toHaveBeenCalledWith('2026-11-18', 1);
    expect(svc.listarExtracoes).toHaveBeenCalledTimes(1);
  });

  it('relógio do aparelho adiantado não esconde o dia de hoje do servidor', async () => {
    mockHojeAparelho = '2026-11-16';
    svc.listarDatasSorteio.mockResolvedValue([HOJE, '2026-11-17']);
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    expect(svc.listarExtracoes).toHaveBeenCalledWith(HOJE, 1);
    fireEvent.press(getByTestId('botao-data-sorteio'));
    expect(JSON.parse(getByTestId('seletor-props').props.children)).toEqual({
      datas: [HOJE, '2026-11-17'],
      selecionada: HOJE,
      hoje: HOJE,
    });
  });

  it('sem datas mostra "Nenhuma extração aberta" e não busca extrações', async () => {
    svc.listarDatasSorteio.mockResolvedValue([]);
    const { findByText, getByTestId } = renderPreview();
    expect(await findByText('Nenhuma extração aberta.')).toBeTruthy();
    expect(svc.listarExtracoes).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('botao-data-sorteio'));
    expect(() => getByTestId('seletor-mock')).toThrow();
  });

  it('botão de data abre o seletor com as datas, a selecionada e hoje', async () => {
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('botao-data-sorteio'));
    expect(JSON.parse(getByTestId('seletor-props').props.children)).toEqual({
      datas: [HOJE, '2026-11-17'],
      selecionada: HOJE,
      hoje: HOJE,
    });
    fireEvent.press(getByTestId('seletor-fechar'));
    expect(() => getByTestId('seletor-mock')).toThrow();
  });

  it('escolher outra data fecha o seletor e recarrega extrações dessa data sem marcar nenhuma', async () => {
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    svc.listarExtracoes.mockResolvedValueOnce([EXT_B]);

    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));

    expect(queryByTestId('seletor-mock')).toBeNull();
    expect(await findByText('Extração CM')).toBeTruthy();
    expect(svc.listarExtracoes).toHaveBeenLastCalledWith('2026-11-17', 1);
    expect(getByTestId('botao-data-sorteio')).toHaveTextContent('17/11/2026', { exact: false });
    expect(queryByTestId('extracao-12-check')).toBeNull();
  });

  it('extrações escolhidas em várias datas continuam marcadas ao trocar de data', async () => {
    svc.listarExtracoes.mockImplementation(async (data: string) => (data === HOJE ? [EXT_A] : [EXT_B]));
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    expect(getByTestId('extracao-11-check')).toBeTruthy();

    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    await findByText('Extração CM');
    fireEvent.press(getByTestId('extracao-12'));
    expect(getByTestId('extracao-12-check')).toBeTruthy();

    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-15'));
    await findByText('Extração PT 10:40');
    expect(getByTestId('extracao-11-check')).toBeTruthy();
    expect(getByTestId('total-bilhete')).toHaveTextContent('R$ 20,00');

    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    await findByText('Extração CM');
    expect(getByTestId('extracao-12-check')).toBeTruthy();
  });

  it('lista as extrações selecionadas de todas as datas e permite remover', async () => {
    svc.listarExtracoes.mockImplementation(async (data: string) => (data === HOJE ? [EXT_A] : [EXT_B]));
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    await findByText('Extração CM');
    fireEvent.press(getByTestId('extracao-12'));

    expect(getByTestId('selecionado-11')).toHaveTextContent('15/11/2026 · PT 10:40');
    expect(getByTestId('selecionado-12')).toHaveTextContent('17/11/2026 · CM');

    fireEvent.press(getByTestId('remover-selecionado-11'));
    expect(queryByTestId('selecionado-11')).toBeNull();
    expect(getByTestId('total-bilhete')).toHaveTextContent('R$ 10,00');
  });

  it('confirmar envia os sorteios de todas as datas escolhidas', async () => {
    svc.listarExtracoes.mockImplementation(async (data: string) => (data === HOJE ? [EXT_A] : [EXT_B]));
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 5 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    await findByText('Extração CM');
    fireEvent.press(getByTestId('extracao-12'));

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    const ids = svc.iniciarVenda.mock.calls[0][0].data.jogos.map((j: any) => j.sorteio_id);
    expect(ids).toEqual([11, 12]);
  });

  it('resposta atrasada da data anterior não substitui as extrações da data escolhida', async () => {
    let resolverHoje: (v: unknown) => void = () => {};
    svc.listarExtracoes
      .mockImplementationOnce(() => new Promise((r) => { resolverHoje = r; }))
      .mockResolvedValueOnce([EXT_B]);
    const { findByText, getByTestId, queryByText } = renderPreview();
    await waitFor(() => expect(svc.listarExtracoes).toHaveBeenCalledWith(HOJE, 1));

    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    expect(await findByText('Extração CM')).toBeTruthy();

    await act(async () => {
      resolverHoje([EXT_A]);
    });

    expect(queryByText('Extração PT 10:40')).toBeNull();
    expect(getByTestId('extracao-12-check')).toBeTruthy();
  });

  it('lista vazia para a data mostra "Nenhuma extração aberta para esta data."', async () => {
    svc.listarExtracoes.mockResolvedValue([]);
    const { findByText } = renderPreview();
    expect(await findByText('Nenhuma extração aberta para esta data.')).toBeTruthy();
  });

  it('erro ao buscar datas mostra Alert com a mensagem do backend', async () => {
    svc.listarDatasSorteio.mockRejectedValue(new Error('Usuário não autenticado'));
    renderPreview();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Usuário não autenticado'));
  });

  it('erro sem mensagem ao buscar datas mostra "Falha ao buscar datas de sorteio"', async () => {
    svc.listarDatasSorteio.mockRejectedValue({});
    renderPreview();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Falha ao buscar datas de sorteio'));
  });

  it('falha ao trocar de data não deixa as extrações da data anterior na tela', async () => {
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    svc.listarExtracoes.mockRejectedValueOnce(new Error('Sem conexão'));

    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Sem conexão'));
    expect(queryByTestId('extracao-11')).toBeNull();
    // A seleção legítima do dia 15 continua no bilhete.
    expect(getByTestId('selecionado-11')).toHaveTextContent('15/11/2026 · PT 10:40');
  });

  it('erro ao buscar extrações mostra Alert', async () => {
    svc.listarExtracoes.mockRejectedValue({});
    renderPreview();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Falha ao buscar extrações'));
  });
});

describe('PreviewScreen — extrações e totais', () => {
  it('alternar extrações muda o multiplicador e o total', async () => {
    const { findByText, getByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    expect(getByText('x 1 extração(ões)')).toBeTruthy();

    fireEvent.press(getByTestId('extracao-12'));
    expect(getByText('x 2 extração(ões)')).toBeTruthy();
    expect(getByTestId('total-bilhete')).toHaveTextContent('R$ 20,00');

    fireEvent.press(getByTestId('extracao-11'));
    expect(getByText('x 1 extração(ões)')).toBeTruthy();
  });

  it('ratear divide o valor entre as extrações', async () => {
    const { findByText, getByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('extracao-12'));
    fireEvent(getByTestId('ratear-switch'), 'valueChange', true);
    expect(getByText('x 1 extração(ões)')).toBeTruthy();
    expect(getByTestId('total-bilhete')).toHaveTextContent('R$ 10,00');
  });

  it('remover item chama removerItem', async () => {
    const { findByText, getByLabelText } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByLabelText('Remover aposta'));
    expect(mockCarrinho.removerItem).toHaveBeenCalledWith('a1');
  });

  it('carrinho vazio mostra aviso e desabilita confirmar', async () => {
    mockCarrinho.itens = [];
    const { findByText, getByTestId } = renderPreview();
    expect(await findByText('Nenhuma aposta no carrinho.')).toBeTruthy();
    expect(getByTestId('confirmar-aposta')).toBeDisabled();
    fireEvent.press(getByTestId('confirmar-aposta'));
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });
});

describe('PreviewScreen — colocação × premiacao_maxima', () => {
  const ITEM_7 = { ...ITEM, id_interno: 'c3', colocacao_final: 7 };
  const EXT_5 = { ...EXT_A, premiacao_maxima: 5 };
  const EXT_10 = { ...EXT_B, premiacao_maxima: 10 };

  it('extração incompatível fica desabilitada com o motivo e a primeira compatível vem marcada', async () => {
    mockCarrinho.itens = [ITEM_7];
    svc.listarExtracoes.mockResolvedValue([EXT_5, EXT_10]);
    const { findByText, getByTestId, queryByTestId, queryByText } = renderPreview();

    expect(await findByText('Paga até o 5º prêmio')).toBeTruthy();
    expect(queryByText('Até 10:25:00')).toBeNull();
    expect(getByTestId('extracao-11').props.accessibilityState).toMatchObject({ disabled: true });
    expect(getByTestId('extracao-12').props.accessibilityState).toMatchObject({ disabled: false });

    fireEvent.press(getByTestId('extracao-11'));
    expect(queryByTestId('selecionado-11')).toBeNull();
    expect(getByTestId('selecionado-12')).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('item adicionado depois desmarca a extração incompatível, inclusive de outra data, e avisa', async () => {
    svc.listarExtracoes.mockImplementation(async (data: string) => (data === HOJE ? [EXT_5] : [EXT_10]));
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    fireEvent.press(tela.getByTestId('botao-data-sorteio'));
    fireEvent.press(tela.getByTestId('escolher-2026-11-17'));
    await tela.findByText('Extração CM');
    fireEvent.press(tela.getByTestId('extracao-12'));
    expect(tela.getByTestId('selecionado-11')).toBeTruthy();

    mockCarrinho.itens = [ITEM, ITEM_7];
    tela.rerender(<PreviewScreen />);

    await waitFor(() => expect(tela.queryByTestId('selecionado-11')).toBeNull());
    expect(tela.getByTestId('selecionado-12')).toBeTruthy();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith(
      'Extração desmarcada',
      '15/11/2026 · PT 10:40: Paga até o 5º prêmio.',
    );
  });

  it('sem premiacao_maxima (backend antigo) nada muda', async () => {
    mockCarrinho.itens = [ITEM_7];
    const { findByText, getByTestId } = renderPreview();
    expect(await findByText('Até 10:25:00')).toBeTruthy();
    expect(getByTestId('extracao-11-check')).toBeTruthy();
  });
});

describe('PreviewScreen — confirmar', () => {
  it('registra o bilhete com o terminal e as extrações selecionadas e mostra a pule', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda).toHaveBeenCalledWith(
      {
        data: {
          terminal_id: 7,
          jogos: [
            {
              sorteio_id: 11,
              modalidade_id: 2,
              palpites: ['1234'],
              colocacao_inicial: 1,
              colocacao_final: 1,
              valor_palpite: 10,
              rateado: true,
            },
          ],
          meio_pagamento: 'DINHEIRO',
        },
      },
      [ITEM],
      10,
    );
    // A pré-validação roda antes da escolha do pagamento.
    const { meio_pagamento: _meio, ...semMeio } = svc.iniciarVenda.mock.calls[0][0].data;
    expect(svc.validarBilhete).toHaveBeenCalledWith({ data: semMeio });
    expect(mockCarrinho.removerItem).toHaveBeenCalled();
    expect(await findByText('PULE 99')).toBeTruthy();

    fireEvent.press(getByTestId('pule'));
    expect(router.dismissAll).toHaveBeenCalled();
  });

  it('pré-validação com erro marca o item e não registra', async () => {
    const ITEM_B = { ...ITEM, id_interno: 'b2', palpites: ['5678'] };
    mockCarrinho.itens = [ITEM, ITEM_B];
    svc.validarBilhete.mockResolvedValue({
      valido: false,
      total_bilhete: 10,
      erro_geral: null,
      erros: [{ indice: 1, sorteio_id: 11, modalidade_id: 2, mensagem: 'Valor R$ 10 excede o limite' }],
    });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda).not.toHaveBeenCalled();
    expect(queryByTestId('erro-item-a1')).toBeNull();
    expect(getByTestId('erro-item-b2')).toHaveTextContent('Valor R$ 10 excede o limite');
    expect(Alert.alert).toHaveBeenCalledWith(
      'Revise a aposta',
      'Há apostas com problema. Corrija os itens marcados no carrinho.',
    );
  });

  it('pré-validação com erro geral avisa e não registra', async () => {
    svc.validarBilhete.mockResolvedValue({
      valido: false,
      total_bilhete: 10,
      erro_geral: 'Dia fechado. Novas vendas só a partir do próximo dia.',
      erros: [],
    });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith(
      'Revise a aposta',
      'Dia fechado. Novas vendas só a partir do próximo dia.',
    );
  });

  it('repetir no comprovante devolve as apostas do bilhete ao carrinho', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    const repetidos = [{ ...ITEM, id_interno: undefined }];
    (BilheteService.itensParaRepetir as jest.Mock).mockResolvedValue({ itens: repetidos, ignorados: 0, avisos: [] });
    const { findByText, getByTestId, queryByText } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    await findByText('PULE 99');

    await act(async () => {
      fireEvent.press(getByTestId('pule-repetir'));
    });

    expect(BilheteService.itensParaRepetir).toHaveBeenCalledWith(99);
    expect(mockCarrinho.adicionarItens).toHaveBeenCalledWith(repetidos, false);
    expect(queryByText('PULE 99')).toBeNull();
    expect(router.dismissAll).not.toHaveBeenCalled();
  });

  it('repetir com erro mantém o comprovante e avisa', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    (BilheteService.itensParaRepetir as jest.Mock).mockRejectedValue(new Error('Erro interno'));
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    await findByText('PULE 99');

    await act(async () => {
      fireEvent.press(getByTestId('pule-repetir'));
    });

    expect(Alert.alert).toHaveBeenCalledWith('Não foi possível repetir', 'Erro interno');
    expect(mockCarrinho.adicionarItens).not.toHaveBeenCalled();
    expect(getByTestId('pule')).toBeTruthy();
  });

  it('usa o terminal salvo quando o contexto não tem terminal', async () => {
    mockAuth.terminal = null;
    (AuthService.getStoredTerminal as jest.Mock).mockResolvedValue({ terminal_id: 8 });
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 1 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(svc.iniciarVenda.mock.calls[0][0].data.terminal_id).toBe(8);
  });

  it('sem terminal avisa e não registra', async () => {
    mockAuth.terminal = null;
    (AuthService.getStoredTerminal as jest.Mock).mockResolvedValue(null);
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(Alert.alert).toHaveBeenCalledWith('Terminal não vinculado', expect.any(String));
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });

  it('erro ao registrar mostra a mensagem do backend', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio 11 não disponível para esta área ou já encerrado' });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(Alert.alert).toHaveBeenCalledWith(
      'Erro ao Registrar',
      'Sorteio 11 não disponível para esta área ou já encerrado',
    );
  });

  it('erro ao registrar recarrega as extrações da mesma data', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio 11 não disponível para esta área ou já encerrado' });
    const { findByText, getByTestId, queryByText, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    svc.listarExtracoes.mockResolvedValue([EXT_B]);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(await findByText('Extração CM')).toBeTruthy();
    expect(queryByText('Extração PT 10:40')).toBeNull();
    expect(svc.listarDatasSorteio).toHaveBeenCalledTimes(2);
    expect(svc.listarExtracoes).toHaveBeenCalledTimes(2);
    expect(svc.listarExtracoes).toHaveBeenLastCalledWith(HOJE, 1);
    // o sorteio 11 encerrou: sai da seleção; nada é marcado sozinho no lugar
    expect(queryByTestId('selecionado-11')).toBeNull();
    expect(queryByTestId('extracao-12-check')).toBeNull();
    expect(getByTestId('confirmar-aposta')).toBeDisabled();
    expect(getByTestId('botao-data-sorteio')).toHaveTextContent('15/11/2026', { exact: false });
  });

  it('erro ao registrar com a data sem sorteio aberto muda para a próxima data', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio 11 não disponível para esta área ou já encerrado' });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    svc.listarDatasSorteio.mockResolvedValue(['2026-11-17']);
    svc.listarExtracoes.mockResolvedValue([EXT_B]);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(await findByText('Extração CM')).toBeTruthy();
    expect(svc.listarExtracoes).toHaveBeenLastCalledWith('2026-11-17', 1);
    expect(getByTestId('botao-data-sorteio')).toHaveTextContent('17/11/2026', { exact: false });
  });

  it('erro ao registrar tira da seleção sorteios de datas que não estão mais disponíveis', async () => {
    svc.listarExtracoes.mockImplementation(async (data: string) => (data === HOJE ? [EXT_A] : [EXT_B]));
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio 12 não disponível para esta área ou já encerrado' });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    await findByText('Extração CM');
    fireEvent.press(getByTestId('extracao-12'));
    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-15'));
    await findByText('Extração PT 10:40');
    svc.listarDatasSorteio.mockResolvedValue([HOJE]);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    await waitFor(() => expect(queryByTestId('selecionado-12')).toBeNull());
    expect(getByTestId('selecionado-11')).toBeTruthy();
  });

  it('recusada por versão desatualizada reverifica a versão e vai para /atualizar', async () => {
    svc.iniciarVenda.mockResolvedValue({
      status: 'recusada',
      mensagem: 'Versão do app desatualizada. Atualize o app para continuar vendendo.',
    });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(mockAppVersao.verificar).toHaveBeenCalledWith(true);
    expect(router.push).toHaveBeenCalledWith('/atualizar');
  });

  it('erro sem mensagem ao registrar mostra texto padrão', async () => {
    svc.iniciarVenda.mockRejectedValue({});
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', 'Houve um erro.');
  });

  it('venda JB nunca revela, mesmo com modo A', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 90, sorteios: [{ instantanea: false }] } });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(await findByText('PULE 90')).toBeTruthy();
    expect(queryByTestId('revelacao')).toBeNull();
  });
});

describe('PreviewScreen — venda pendente (ADR-001)', () => {
  const PENDENTE = {
    chave: 'v-abc-123456',
    payload: { data: { terminal_id: 7, chave_idempotencia: 'v-abc-123456', jogos: [] } },
    itens: [ITEM],
    em: 1,
    totalEstimado: 10,
  };

  async function confirmar(getByTestId: any) {
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
  }

  it('sem resposta do servidor: avisa, mantém o carrinho e bloqueia nova venda', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'pendente', venda: PENDENTE, mensagem: 'Sem resposta do servidor.' });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await confirmar(getByTestId);

    expect(Alert.alert).toHaveBeenCalledWith('Venda não confirmada', 'Sem resposta do servidor.');
    expect(mockCarrinho.removerItem).not.toHaveBeenCalled();
    expect(getByTestId('venda-pendente')).toHaveTextContent(/R\$ 10,00/);
    expect(getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('pendência salva de antes (reinício do app) aparece ao abrir e bloqueia nova venda', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    const { findByTestId, findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    expect(await findByTestId('venda-pendente')).toBeTruthy();
    expect(getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('falha ao ler a pendência não libera a venda; tentar de novo libera', async () => {
    (carregarVendaPendente as jest.Mock).mockRejectedValueOnce(new Error('disco'));
    const { findByTestId, findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    const repetirCarga = await findByTestId('recarregar-pendencia');
    expect(getByTestId('confirmar-aposta')).toBeDisabled();

    await act(async () => {
      fireEvent.press(repetirCarga);
    });

    await waitFor(() => expect(getByTestId('confirmar-aposta')).toBeEnabled());
    expect(queryByTestId('recarregar-pendencia')).toBeNull();
  });

  it('venda antiga que não consta para o usuário: avisa sem dados da aposta e não bloqueia', async () => {
    svc.conciliarVendaAntiga.mockResolvedValue({ status: 'nao-consta', codigo: 'v-antiga-abcdef' });
    const { findByTestId, findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    const aviso = await findByTestId('venda-antiga');
    expect(aviso).toHaveTextContent(/v-antiga-abcdef/);
    expect(aviso).not.toHaveTextContent(/R\$|1234|MILHAR/);
    await waitFor(() => expect(getByTestId('confirmar-aposta')).toBeEnabled());
  });

  it.each([
    ['com código', 'v-ilegivel-abcdef', /Código: v-ilegivel-abcdef/],
    ['sem código', '', /informe seu usuário e o horário da venda/],
  ])('registro ilegível %s: avisa, orienta o suporte e não bloqueia', async (_nome, codigo, texto) => {
    (codigosIlegiveis as jest.Mock).mockResolvedValue([codigo]);
    const { findByTestId, findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    const aviso = await findByTestId('venda-ilegivel');
    expect(aviso).toHaveTextContent(texto);
    expect(aviso).toHaveTextContent(/suporte da banca/);
    expect(aviso).not.toHaveTextContent(/R\$|1234|MILHAR/);
    expect(queryByTestId('venda-antiga')).toBeNull();
    await waitFor(() => expect(getByTestId('confirmar-aposta')).toBeEnabled());
  });

  it('venda antiga confirmada para o usuário: mostra o comprovante dela e mantém o carrinho', async () => {
    svc.conciliarVendaAntiga.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 90 }, itens: [] });
    const { findByText } = renderPreview();

    expect(await findByText('PULE 90')).toBeTruthy();
    expect(Alert.alert).toHaveBeenCalledWith('Venda anterior confirmada', expect.any(String));
    expect(mockCarrinho.removerItem).not.toHaveBeenCalled();
  });

  it('sem conseguir conciliar a venda antiga, não libera a venda', async () => {
    svc.conciliarVendaAntiga.mockRejectedValueOnce(new Error('sem rede'));
    const { findByTestId, findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    expect(await findByTestId('recarregar-pendencia')).toBeTruthy();
    // O motivo aparece: num conflito de vendedor, tentar de novo sem sair não resolve.
    expect(getByTestId('erro-pendencia')).toHaveTextContent(/sem rede/);
    expect(getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('sessão encerrada durante a validação: a venda não é enviada', async () => {
    let ativa = true;
    mockCarrinho.capturarSessao.mockReturnValue(() => ativa);
    svc.validarBilhete.mockImplementation(async () => {
      ativa = false;
      return null;
    });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await confirmar(getByTestId);

    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });

  it('sessão encerrada durante o envio: nem aviso nem comprovante para o operador seguinte', async () => {
    let ativa = true;
    mockCarrinho.capturarSessao.mockReturnValue(() => ativa);
    svc.iniciarVenda.mockImplementation(async () => {
      ativa = false;
      return { status: 'confirmada', bilhete: { jb_id: 55 } };
    });
    const { findByText, getByTestId, queryByText } = renderPreview();
    await findByText('Extração PT 10:40');
    (Alert.alert as jest.Mock).mockClear();

    await confirmar(getByTestId);

    expect(svc.iniciarVenda).toHaveBeenCalled();
    expect(queryByText('PULE 55')).toBeNull();
    // Só o diálogo do total, respondido por quem vendeu.
    expect((Alert.alert as jest.Mock).mock.calls.map((c) => c[0])).toEqual(['Enviar aposta']);
  });

  it.each([
    ['reenviar', 'reenviar-venda', 'enviarVenda', { status: 'confirmada', bilhete: { jb_id: 56 } }],
    ['verificar', 'verificar-venda', 'resolverPendente', { status: 'sem-resposta', mensagem: 'x' }],
  ])('sessão encerrada ao %s: a resposta é ignorada', async (_nome, botao, metodo, resposta) => {
    let ativa = true;
    mockCarrinho.capturarSessao.mockReturnValue(() => ativa);
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc[metodo].mockImplementation(async () => {
      ativa = false;
      return resposta;
    });
    const { findByTestId, queryByText } = renderPreview();
    const alvo = await findByTestId(botao);
    await waitFor(() => expect(alvo).toBeEnabled());
    (Alert.alert as jest.Mock).mockClear();

    await act(async () => {
      fireEvent.press(alvo);
    });

    expect(svc[metodo]).toHaveBeenCalled();
    expect(queryByText('PULE 56')).toBeNull();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('sessão encerrada com o envio falhando: sem aviso para o operador seguinte', async () => {
    let ativa = true;
    mockCarrinho.capturarSessao.mockReturnValue(() => ativa);
    svc.iniciarVenda.mockImplementation(async () => {
      ativa = false;
      throw new Error('disco');
    });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    (Alert.alert as jest.Mock).mockClear();

    await confirmar(getByTestId);

    // Só o diálogo do total, respondido por quem vendeu.
    expect((Alert.alert as jest.Mock).mock.calls.map((c) => c[0])).toEqual(['Enviar aposta']);
  });

  it('voltar e reabrir o carrinho durante a validação não vende duas vezes', async () => {
    let liberar: (v: null) => void = () => {};
    svc.validarBilhete.mockImplementationOnce(() => new Promise((ok) => (liberar = ok)));
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 59 } });
    const primeira = renderPreview();
    await primeira.findByText('Extração PT 10:40');
    await confirmar(primeira.getByTestId);
    primeira.unmount();

    const segunda = renderPreview();
    await segunda.findByText('Extração PT 10:40');
    await waitFor(() => expect(segunda.getByTestId('confirmar-aposta')).toBeEnabled());
    await confirmar(segunda.getByTestId);

    expect(Alert.alert).toHaveBeenCalledWith('Aguarde', expect.any(String));
    await act(async () => liberar(null));
    expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
  });

  it('sessão encerrada ao repetir do comprovante: as apostas não voltam ao carrinho', async () => {
    let ativa = true;
    mockCarrinho.capturarSessao.mockReturnValue(() => ativa);
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 57 } });
    (BilheteService.itensParaRepetir as jest.Mock).mockImplementation(async () => {
      ativa = false;
      return { itens: [ITEM], ignorados: 0, avisos: [] };
    });
    const { findByText, findByTestId, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await confirmar(getByTestId);
    const repetir = await findByTestId('pule-repetir');

    await act(async () => {
      fireEvent.press(repetir);
    });

    expect(BilheteService.itensParaRepetir).toHaveBeenCalledWith(57);
    expect(mockCarrinho.adicionarItens).not.toHaveBeenCalled();
  });

  it('sessão encerrada durante a carga da pendência: nada é liberado', async () => {
    mockCarrinho.capturarSessao.mockReturnValue(() => false);
    svc.conciliarVendaAntiga.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 58 }, itens: [] });
    const { findByText, queryByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    expect(queryByText('PULE 58')).toBeNull();
    expect(getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('reenviar manda a venda pendente e, confirmada, mostra a pule e limpa o carrinho dela', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc.enviarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 77, reenvio: true } });
    const { findByTestId, findByText, queryByTestId } = renderPreview();
    const botao = await findByTestId('reenviar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(svc.enviarVenda).toHaveBeenCalledWith(PENDENTE);
    expect(await findByText('PULE 77')).toBeTruthy();
    expect(mockCarrinho.removerItem).toHaveBeenCalled();
    expect(queryByTestId('venda-pendente')).toBeNull();
  });

  it('venda confirmada depois de um reinício não apaga apostas novas do carrinho', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ ...PENDENTE, itens: [{ ...ITEM, id_interno: 'antigo' }] });
    svc.enviarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 77 } });
    const { findByTestId, findByText } = renderPreview();
    const botao = await findByTestId('reenviar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(await findByText('PULE 77')).toBeTruthy();
    // Só o id vendido é pedido; as apostas novas têm outro id e ficam.
    expect(mockCarrinho.removerItem.mock.calls).toEqual([['antigo']]);
  });

  it('reenviar ainda sem rede mantém a pendência', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc.enviarVenda.mockResolvedValue({ status: 'pendente', venda: PENDENTE, mensagem: 'Sem resposta do servidor.' });
    const { findByTestId, getByTestId } = renderPreview();
    const botao = await findByTestId('reenviar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(Alert.alert).toHaveBeenCalledWith('Venda não confirmada', 'Sem resposta do servidor.');
    expect(getByTestId('venda-pendente')).toBeTruthy();
  });

  it('reenvio recusado pelo servidor descarta a pendência e devolve os itens ao carrinho', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc.enviarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio 11 não disponível para esta área ou já encerrado' });
    const { findByTestId, queryByTestId } = renderPreview();
    const botao = await findByTestId('reenviar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', 'Sorteio 11 não disponível para esta área ou já encerrado');
    expect(mockCarrinho.restaurarItens).toHaveBeenCalledWith([ITEM]);
    expect(queryByTestId('venda-pendente')).toBeNull();
  });

  it('verificar: bilhete gravado no servidor mostra a pule', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc.resolverPendente.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 78 } });
    const { findByTestId, findByText } = renderPreview();
    const botao = await findByTestId('verificar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(svc.resolverPendente).toHaveBeenCalledWith(PENDENTE);
    expect(await findByText('PULE 78')).toBeTruthy();
  });

  it('verificar: venda não registrada descarta a pendência, devolve os itens e libera nova venda', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc.resolverPendente.mockResolvedValue({ status: 'nao-registrada', venda: PENDENTE });
    const { findByTestId, findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    const botao = await findByTestId('verificar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(mockCarrinho.restaurarItens).toHaveBeenCalledWith([ITEM]);
    expect(Alert.alert).toHaveBeenCalledWith('Venda não registrada', expect.any(String));
    expect(queryByTestId('venda-pendente')).toBeNull();
    expect(getByTestId('confirmar-aposta')).not.toBeDisabled();
  });

  it('verificar: venda não registrada que volta ao carrinho avisa que as apostas continuam lá', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    mockCarrinho.restaurarItens.mockReturnValueOnce(true);
    svc.resolverPendente.mockResolvedValue({ status: 'nao-registrada', venda: PENDENTE });
    const { findByTestId } = renderPreview();
    const botao = await findByTestId('verificar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Venda não registrada',
      'O servidor não recebeu esta venda. As apostas continuam no carrinho.',
    );
  });

  it('verificar: venda não registrada que não cabe no carrinho atual pede para refazer', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    mockCarrinho.restaurarItens.mockReturnValueOnce(false);
    svc.resolverPendente.mockResolvedValue({ status: 'nao-registrada', venda: PENDENTE });
    const { findByTestId } = renderPreview();
    const botao = await findByTestId('verificar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Venda não registrada',
      'O servidor não recebeu esta venda, e as apostas dela não cabem no carrinho atual (outro jogo ou limite de 150). Refaça as apostas.',
    );
  });

  it('verificar sem rede avisa e mantém a pendência', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    svc.resolverPendente.mockResolvedValue({ status: 'sem-resposta', mensagem: 'Não foi possível conectar ao servidor.' });
    const { findByTestId, getByTestId } = renderPreview();
    const botao = await findByTestId('verificar-venda');
    await waitFor(() => expect(botao).toBeEnabled());

    await act(async () => {
      fireEvent.press(botao);
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Não foi possível verificar',
      'Não foi possível conectar ao servidor. A venda continua pendente.',
    );
    expect(getByTestId('venda-pendente')).toBeTruthy();
  });
});

describe('PreviewScreen — cartela de dezenas', () => {
  const CARTELA = {
    id_interno: 'q1',
    filtro_banca: 2,
    modalidade: { id: 5, nome: 'Quininha 13', sigla: 'QUI', digitos: 2 },
    palpites: ['01', '05', '09', '13', '22', '31', '40', '44', '51', '60', '66', '71', '80'],
    colocacao_inicial: 1,
    colocacao_final: 1,
    valor_palpite: 2,
    bitT_rateado: true,
    total_item: 2,
  };

  it('busca datas e extrações do jogo do carrinho', async () => {
    mockCarrinho.itens = [CARTELA];
    renderPreview();
    await waitFor(() => expect(svc.listarExtracoes).toHaveBeenCalledWith(HOJE, 2));
    expect(svc.listarDatasSorteio).toHaveBeenCalledWith(2);
  });

  it('mostra a cartela com a quantidade de dezenas, sem colocação nem rateio', async () => {
    mockCarrinho.itens = [CARTELA];
    const { findByText, queryByText, getByText } = renderPreview();
    expect(await findByText('13 dezenas')).toBeTruthy();
    expect(getByText('01 05 09 13 22 31 40 44 51 60 66 71 80')).toBeTruthy();
    expect(queryByText(/Rateado/)).toBeNull();
    expect(queryByText(/1º ao 1º/)).toBeNull();
  });

  it('não rateia a cartela entre extrações: cada extração cobra a cartela inteira', async () => {
    mockCarrinho.itens = [CARTELA];
    mockCarrinho.getTotalEstimado.mockReturnValue(2);
    const { findByText, getByTestId, queryByTestId, getByText } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('extracao-12'));
    expect(queryByTestId('ratear-switch')).toBeNull();
    expect(getByText('x 2 extração(ões)')).toBeTruthy();
    expect(getByTestId('total-bilhete')).toHaveTextContent('R$ 4,00');
  });
});

describe('PreviewScreen — jogo instantâneo', () => {
  const MILHAR_INST = {
    id_interno: 'i1',
    filtro_banca: 5,
    modalidade: { id: 22, nome: 'Milhar Instantânea', sigla: 'MINST', digitos: 4, qtd_premios: 5 },
    palpites: ['2545', '6545'],
    colocacao_inicial: 1,
    colocacao_final: 1,
    valor_palpite: 0.5,
    bitT_rateado: false,
    total_item: 1,
  };
  const DEZENA_INST = {
    ...MILHAR_INST,
    id_interno: 'i2',
    modalidade: { id: 39, nome: 'Dezena Instantânea', sigla: 'DINST', digitos: 2, qtd_premios: 5 },
    palpites: ['85', '94'],
    colocacao_final: 5,
    total_item: 5,
  };

  beforeEach(() => {
    mockCarrinho.itens = [MILHAR_INST, DEZENA_INST];
    mockCarrinho.getTotalEstimado.mockReturnValue(6);
  });

  it('não busca datas nem extrações e mostra o sorteio na hora', async () => {
    const { findByText, queryByTestId, getByTestId } = renderPreview();
    expect(await findByText(/sorteio é feito na hora/)).toBeTruthy();
    expect(svc.listarDatasSorteio).not.toHaveBeenCalled();
    expect(svc.listarExtracoes).not.toHaveBeenCalled();
    expect(queryByTestId('botao-data-sorteio')).toBeNull();
    expect(getByTestId('total-bilhete')).toHaveTextContent('R$ 6,00');
    expect(getByTestId('confirmar-aposta')).not.toBeDisabled();
  });

  it('envia um jogo por item, sem sorteio_id, e mostra a pule', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 77 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText(/sorteio é feito na hora/);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    const payload = svc.iniciarVenda.mock.calls[0][0];
    expect(payload.data.terminal_id).toBe(7);
    expect(payload.data.jogos).toEqual([
      { modalidade_id: 22, palpites: ['2545', '6545'], colocacao_inicial: 1, colocacao_final: 1, valor_palpite: 0.5, rateado: false },
      { modalidade_id: 39, palpites: ['85', '94'], colocacao_inicial: 1, colocacao_final: 5, valor_palpite: 0.5, rateado: false },
    ]);
    // A pré-validação roda antes da escolha do pagamento.
    const { meio_pagamento, ...semMeio } = payload.data;
    expect(meio_pagamento).toBe('DINHEIRO');
    expect(svc.validarBilhete).toHaveBeenCalledWith({ data: semMeio });
    expect(svc.iniciarVenda.mock.calls[0][1]).toEqual([MILHAR_INST, DEZENA_INST]);
    expect(await findByText('PULE 77')).toBeTruthy();
    expect(mockCarrinho.removerItem).toHaveBeenCalled();
  });

  it('durante o envio mostra "Aguarde o sorteio..."', async () => {
    let concluir: (v: unknown) => void = () => {};
    svc.iniciarVenda.mockReturnValue(new Promise((r) => (concluir = r)));
    const { findByText, getByTestId } = renderPreview();
    await findByText(/sorteio é feito na hora/);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(await findByText('Aguarde o sorteio...')).toBeTruthy();

    await act(async () => {
      concluir({ status: 'confirmada', bilhete: { jb_id: 78 } });
    });
    expect(await findByText('PULE 78')).toBeTruthy();
  });

  it('erro da pré-validação aparece no item', async () => {
    svc.validarBilhete.mockResolvedValue({
      valido: false,
      total_bilhete: 1,
      erro_geral: null,
      erros: [{ indice: 1, sorteio_id: 0, modalidade_id: 39, mensagem: 'Dezena repetida: 85' }],
    });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText(/sorteio é feito na hora/);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda).not.toHaveBeenCalled();
    expect(queryByTestId('erro-item-i1')).toBeNull();
    expect(getByTestId('erro-item-i2')).toHaveTextContent('Dezena repetida: 85');
  });

  it('recusa do backend aparece na tela e não recarrega sorteios', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Jogo instantâneo é vendido em bilhete separado.' });
    const { findByText, getByTestId } = renderPreview();
    await findByText(/sorteio é feito na hora/);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', 'Jogo instantâneo é vendido em bilhete separado.');
    expect(mockCarrinho.restaurarItens).toHaveBeenCalledWith([MILHAR_INST, DEZENA_INST]);
    expect(svc.listarDatasSorteio).not.toHaveBeenCalled();
  });

  const BILHETE_INST = {
    jb_id: 80,
    premio_total: 0,
    sorteios: [
      {
        instantanea: true,
        modalidade_apresentacao: 'Milhar Instantânea',
        modalidade_sigla: 'MINST',
        palpites: ['2545'],
        numeros_sorteados: [{ posicao: 1, numero: '2545', grupo: 12, grupo_descricao: 'Elefante' }],
        sorteado_colocacao: '0',
      },
    ],
  };

  const vender = async () => {
    const tela = renderPreview();
    await tela.findByText(/sorteio é feito na hora/);
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    return tela;
  };

  it('modo A: revela e depois mostra o pule; carrinho já limpo', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText, getByTestId, queryByText } = await vender();
    expect(await findByText('REVELACAO A 1')).toBeTruthy();
    expect(queryByText('PULE 80')).toBeNull();
    expect(mockCarrinho.removerItem).toHaveBeenCalled();
    fireEvent.press(getByTestId('revelacao'));
    expect(await findByText('PULE 80')).toBeTruthy();
  });

  it('modo C também revela', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('C');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText } = await vender();
    expect(await findByText('REVELACAO C 1')).toBeTruthy();
  });

  it('modo N: pule direto', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('N');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText, queryByTestId } = await vender();
    expect(await findByText('PULE 80')).toBeTruthy();
    expect(queryByTestId('revelacao')).toBeNull();
  });

  it('pendente reenviada e confirmada revela', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    (carregarVendaPendente as jest.Mock).mockResolvedValue({
      chave: 'v-inst-123456',
      payload: { data: { terminal_id: 7, chave_idempotencia: 'v-inst-123456', jogos: [] } },
      itens: [MILHAR_INST],
      em: 1,
    });
    svc.enviarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { ...BILHETE_INST, reenvio: true } });
    const { findByTestId, findByText } = renderPreview();
    const botao = await findByTestId('reenviar-venda');
    await waitFor(() => expect(botao).toBeEnabled());
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(await findByText('REVELACAO A 1')).toBeTruthy();
  });

  it('voltar do Android durante a revelação mostra o pule, sem fechar a modal', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText, UNSAFE_getByType } = await vender();
    expect(await findByText('REVELACAO A 1')).toBeTruthy();
    act(() => {
      UNSAFE_getByType(Modal).props.onRequestClose();
    });
    expect(await findByText('PULE 80')).toBeTruthy();
  });

  it('bilhete malformado no modo A ainda mostra a pule e limpa o carrinho, sem alerta de erro', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    const BILHETE_QUEBRADO = {
      jb_id: 81,
      premio_total: 0,
      sorteios: [
        {
          instantanea: true,
          modalidade_apresentacao: 'Milhar Instantânea',
          modalidade_sigla: 'MINST',
          palpites: ['2545'],
          numeros_sorteados: [null],
          sorteado_colocacao: '0',
        },
      ],
    };
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_QUEBRADO });
    const { findByText, queryByTestId } = await vender();
    expect(await findByText('PULE 81')).toBeTruthy();
    expect(queryByTestId('revelacao')).toBeNull();
    expect(mockCarrinho.removerItem).toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalledWith('Erro ao Registrar', expect.anything());
  });

  describe('falha de resultado (A29)', () => {
    const detalheMock = BilheteService.detalhe as jest.Mock;
    const FALHA = { ...BILHETE_INST, sorteios: [{ ...BILHETE_INST.sorteios[0], numeros_sorteados: [] }] };
    const venderComFalha = async (modo = 'N') => {
      svc.modoResultadoInstantaneo.mockReturnValue(modo);
      svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: FALHA });
      const tela = await vender();
      await tela.findByText('PULE 80');
      return tela;
    };
    const consultar = (tela: any) =>
      act(async () => {
        fireEvent.press(tela.getByTestId('pule-consultar'));
      });

    it.each(['N', 'C', 'A'])('modo %s: pule sem revelação, e consultar só relê o bilhete', async (modo) => {
      const tela = await venderComFalha(modo);
      expect(tela.queryByTestId('revelacao')).toBeNull();
      detalheMock.mockResolvedValue({ ...BILHETE_INST, bilhete_numero: 80 });
      await consultar(tela);
      expect(BilheteService.detalhe).toHaveBeenCalledWith(80);
      expect(tela.getByText('PULE 80')).toBeTruthy();
      expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
      expect(svc.enviarVenda).not.toHaveBeenCalled();
      expect(Alert.alert).not.toHaveBeenCalledWith('Resultado indisponível', expect.anything());
    });

    it('consulta que ainda falha ou dá erro avisa e mantém o pule', async () => {
      const tela = await venderComFalha();
      detalheMock.mockResolvedValueOnce(FALHA);
      await consultar(tela);
      expect(Alert.alert).toHaveBeenCalledWith('Resultado indisponível', expect.stringContaining('já está registrada'));
      detalheMock.mockRejectedValueOnce(new Error('Sem conexão'));
      await consultar(tela);
      expect(Alert.alert).toHaveBeenCalledWith('Não foi possível consultar', 'Sem conexão');
      expect(tela.getByText('PULE 80')).toBeTruthy();
      expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
    });

    it('bilhete cancelado nesse meio-tempo não deixa comprovante', async () => {
      const tela = await venderComFalha();
      detalheMock.mockResolvedValueOnce({ ...BILHETE_INST, cancelado: 'S' });
      await consultar(tela);
      expect(Alert.alert).toHaveBeenCalledWith('Bilhete cancelado', expect.any(String));
      expect(tela.queryByText('PULE 80')).toBeNull();
    });

    it('resposta depois de fechar o pule não o reabre', async () => {
      const tela = await venderComFalha();
      let responder: (b: unknown) => void = () => {};
      detalheMock.mockReturnValueOnce(new Promise((r) => { responder = r; }));
      await consultar(tela);
      fireEvent.press(tela.getByTestId('pule'));
      await act(async () => responder(BILHETE_INST));
      expect(tela.queryByText('PULE 80')).toBeNull();
    });
  });
});

describe('PreviewScreen — estimativa da venda pendente (CR-07)', () => {
  const EXT_C = { sorteio_id: 13, extracao_id: 3, descricao: 'FED', descricao_mobile: 'FED', hora_limite: '18:00:00' };
  const pendente = (extra = {}) => ({
    chave: 'v-est-123456',
    payload: { data: { terminal_id: 7, chave_idempotencia: 'v-est-123456', jogos: [] } },
    itens: [ITEM],
    em: 1,
    ...extra,
  });

  it.each([
    ['sem rateio', false, 30],
    ['com rateio', true, 10],
  ])('R$ 10 em três extrações %s envia a estimativa de R$ %p', async (_nome, ratear, esperado) => {
    svc.listarExtracoes.mockResolvedValue([EXT_A, EXT_B, EXT_C]);
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 1 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('extracao-12'));
    fireEvent.press(getByTestId('extracao-13'));
    if (ratear) fireEvent(getByTestId('ratear-switch'), 'valueChange', true);

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda.mock.calls[0][2]).toBe(esperado);
  });

  it('seleções em datas distintas entram na estimativa', async () => {
    svc.listarExtracoes.mockImplementation(async (data: string) => (data === HOJE ? [EXT_A] : [EXT_B]));
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 1 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    fireEvent.press(getByTestId('botao-data-sorteio'));
    fireEvent.press(getByTestId('escolher-2026-11-17'));
    await findByText('Extração CM');
    fireEvent.press(getByTestId('extracao-12'));

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda.mock.calls[0][2]).toBe(20);
  });

  it('instantâneo: a estimativa é o subtotal', async () => {
    mockCarrinho.itens = [{ ...ITEM, filtro_banca: 5 }];
    mockCarrinho.getTotalEstimado.mockReturnValue(6);
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 1 } });
    const { findByText, getByTestId } = renderPreview();
    await findByText(/sorteio é feito na hora/);
    await waitFor(() => expect(getByTestId('confirmar-aposta')).toBeEnabled());

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(svc.iniciarVenda.mock.calls[0][2]).toBe(6);
  });

  it('depois de reiniciar mostra a estimativa gravada no envio, rotulada', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(pendente({ totalEstimado: 30 }));
    const { findByTestId } = renderPreview();
    expect(await findByTestId('venda-pendente')).toHaveTextContent(/total estimado de R\$ 30,00/);
  });

  it('tentativa antiga sem total não mostra valor', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(pendente());
    const { findByTestId } = renderPreview();
    expect(await findByTestId('venda-pendente')).not.toHaveTextContent(/R\$/);
  });
});

describe('PreviewScreen — repetir do comprovante com avisos (CR-09/10)', () => {
  const repetidos = [{ ...ITEM, id_interno: undefined }];
  const AVISO = 'O valor por palpite mudou.';

  async function repetirNoPule() {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    (BilheteService.itensParaRepetir as jest.Mock).mockResolvedValue({ itens: repetidos, ignorados: 1, avisos: [AVISO] });
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    await tela.findByText('PULE 99');
    await act(async () => {
      fireEvent.press(tela.getByTestId('pule-repetir'));
    });
    const [, texto, botoes, opcoes] = (Alert.alert as jest.Mock).mock.calls.find((c) => c[0] === 'Repetir bilhete');
    return { tela, texto, botoes, opcoes };
  }

  it('mostra as perdas antes de incluir e só inclui depois de confirmar', async () => {
    const { tela, texto, botoes } = await repetirNoPule();
    expect(texto).toContain(AVISO);
    expect(texto).toContain('1 aposta não foi repetida');
    expect(mockCarrinho.adicionarItens).not.toHaveBeenCalled();

    await act(async () => botoes.find((b) => b.text === 'Incluir').onPress());

    expect(mockCarrinho.adicionarItens).toHaveBeenCalledWith(repetidos, false);
    expect(tela.queryByText('PULE 99')).toBeNull();
  });

  it.each([
    ['Voltar', (b: any) => b.botoes.find((x) => x.text === 'Voltar').onPress()],
    ['fechar o aviso', (b: any) => b.opcoes.onDismiss()],
  ])('recusar (%s) mantém o carrinho e o comprovante', async (_nome, recusar) => {
    const aviso = await repetirNoPule();

    await act(async () => recusar(aviso));

    expect(mockCarrinho.adicionarItens).not.toHaveBeenCalled();
    expect(aviso.tela.getByTestId('pule')).toBeTruthy();
  });
});

describe('PreviewScreen — recuperação sem perder nem duplicar apostas', () => {
  const A2 = { ...ITEM, id_interno: 'a2' };
  const PENDENTE = {
    chave: 'v-abc-123456',
    payload: { data: { terminal_id: 7, chave_idempotencia: 'v-abc-123456', jogos: [] } },
    itens: [ITEM, A2],
    em: 1,
  };

  async function abrirPendente() {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    await waitFor(() => expect(tela.getByTestId('reenviar-venda')).toBeEnabled());
    return tela;
  }

  it('confirmada depois de mexer no carrinho: sai só o que foi vendido', async () => {
    mockCarrinho.itens = [ITEM, { ...ITEM, id_interno: 'c3' }];
    svc.resolverPendente.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 77 } });
    const tela = await abrirPendente();

    await act(async () => {
      fireEvent.press(tela.getByTestId('verificar-venda'));
    });

    expect(mockCarrinho.removerItem.mock.calls.map((c) => c[0])).toEqual(['a1', 'a2']);
    expect(mockCarrinho.limparCarrinho).not.toHaveBeenCalled();
  });

  it('reenvio recusado com apostas que não cabem mais: avisa para refazer', async () => {
    svc.enviarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio encerrado.' });
    mockCarrinho.restaurarItens.mockReturnValueOnce(false);
    const tela = await abrirPendente();

    await act(async () => {
      fireEvent.press(tela.getByTestId('reenviar-venda'));
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Erro ao Registrar',
      expect.stringMatching(/^Sorteio encerrado\. .*Refaça as apostas\.$/),
    );
  });

  it.each(['reenviar-venda', 'verificar-venda'])(
    'tela reaberta com a operação em voo (%s): não dispara outra',
    async (botao) => {
      let concluir: (v: any) => void = () => {};
      const emVoo = () => new Promise<any>((ok) => (concluir = ok));
      svc.enviarVenda.mockImplementation(emVoo);
      svc.resolverPendente.mockImplementation(emVoo);
      const primeira = await abrirPendente();
      await act(async () => {
        fireEvent.press(primeira.getByTestId(botao));
      });
      primeira.unmount();

      const segunda = await abrirPendente();
      await act(async () => {
        fireEvent.press(segunda.getByTestId(botao));
      });

      expect(svc.enviarVenda.mock.calls.length + svc.resolverPendente.mock.calls.length).toBe(1);
      expect(Alert.alert).toHaveBeenCalledWith('Aguarde', expect.any(String));
      await act(async () => concluir({ status: 'sem-resposta', venda: PENDENTE, mensagem: 'x' }));
    },
  );
});

describe('PreviewScreen — resposta depois de sair da tela', () => {
  it('venda confirmada avisa que o bilhete foi registrado', async () => {
    let concluir: (v: any) => void = () => {};
    svc.iniciarVenda.mockReturnValue(new Promise((ok) => (concluir = ok)));
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    tela.unmount();

    await act(async () => concluir({ status: 'confirmada', bilhete: { jb_id: 99 } }));

    expect(Alert.alert).toHaveBeenCalledWith('Venda registrada', expect.stringContaining('Bilhetes'));
    expect(mockCarrinho.removerItem).toHaveBeenCalledWith('a1');
  });

  it('saiu com a revisão do "Repetir" aberta: nada entra no carrinho', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    (BilheteService.itensParaRepetir as jest.Mock).mockResolvedValue({ itens: [ITEM], ignorados: 0, avisos: ['Mudou.'] });
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    await act(async () => {
      fireEvent.press(await tela.findByTestId('pule-repetir'));
    });
    const [, , botoes] = (Alert.alert as jest.Mock).mock.calls.find((c) => c[0] === 'Repetir bilhete');
    tela.unmount();

    await act(async () => botoes.find((b) => b.text === 'Incluir').onPress());

    expect(mockCarrinho.adicionarItens).not.toHaveBeenCalled();
  });

  it('repetição abandonada não mexe no carrinho', async () => {
    let concluir: (v: any) => void = () => {};
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    (BilheteService.itensParaRepetir as jest.Mock).mockReturnValue(new Promise((ok) => (concluir = ok)));
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    await act(async () => {
      fireEvent.press(await tela.findByTestId('pule-repetir'));
    });
    tela.unmount();

    await act(async () => concluir({ itens: [ITEM], ignorados: 0, avisos: [] }));

    expect(mockCarrinho.adicionarItens).not.toHaveBeenCalled();
  });
});

describe('PreviewScreen — pendência resolvida por outra instância', () => {
  const PENDENTE = {
    chave: 'v-abc-123456',
    payload: { data: { terminal_id: 7, chave_idempotencia: 'v-abc-123456', jogos: [] } },
    itens: [ITEM],
    em: 1,
  };

  it.each(['reenviar-venda', 'verificar-venda'])(
    'registro já saiu do aparelho (%s): só atualiza o cartão',
    async (botao) => {
      (carregarVendaPendente as jest.Mock).mockResolvedValueOnce(PENDENTE).mockResolvedValue(null);
      const tela = renderPreview();
      await tela.findByText('Extração PT 10:40');
      await waitFor(() => expect(tela.getByTestId(botao)).toBeEnabled());

      await act(async () => {
        fireEvent.press(tela.getByTestId(botao));
      });

      expect(svc.enviarVenda).not.toHaveBeenCalled();
      expect(svc.resolverPendente).not.toHaveBeenCalled();
      expect(tela.queryByTestId('venda-pendente')).toBeNull();
      expect(mockCarrinho.restaurarItens).not.toHaveBeenCalled();
    },
  );
});

describe('PreviewScreen — recusas do servidor (CR-13/15)', () => {
  it('recusa final depois de pré-validação positiva mostra a orientação e preserva o carrinho', async () => {
    const mensagem = 'Valor R$ 50,00 excede o limite de R$ 20,00 para esta modalidade';
    svc.validarBilhete.mockResolvedValue({ valido: true, total_bilhete: 10, erro_geral: null, erros: [] });
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', mensagem);
    expect(mockCarrinho.restaurarItens).toHaveBeenCalledWith([ITEM]);
    expect(mockCarrinho.removerItem).not.toHaveBeenCalled();
    expect(queryByTestId('pule')).toBeNull();
  });

  it('cartela recusada na pré-validação (B3) marca o item e não emite recibo', async () => {
    const mensagem = 'Qtd Números (13) sempre ganha nas faixas pagas.';
    mockCarrinho.itens = [{ ...ITEM, filtro_banca: 2 }];
    svc.validarBilhete.mockResolvedValue({
      valido: false,
      total_bilhete: 0,
      erro_geral: null,
      erros: [{ indice: 0, sorteio_id: 11, modalidade_id: 2, mensagem }],
    });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');

    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });

    expect(getByTestId('erro-item-a1')).toHaveTextContent(mensagem);
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
    expect(queryByTestId('pule')).toBeNull();
  });

  it('colocação igual à premiacao_maxima é aceita (fronteira)', async () => {
    mockCarrinho.itens = [{ ...ITEM, colocacao_final: 5 }];
    svc.listarExtracoes.mockResolvedValue([{ ...EXT_A, premiacao_maxima: 5 }]);
    const { findByText, getByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    expect(getByTestId('extracao-11-check')).toBeTruthy();
    expect(getByTestId('extracao-11').props.accessibilityState).toMatchObject({ disabled: false });
  });
});

describe('PreviewScreen — diálogo do total (A13)', () => {
  /** Deixa o diálogo aberto e devolve como respondê-lo. */
  async function abrirDialogo(tela: ReturnType<typeof renderPreview>) {
    (Alert.alert as jest.Mock).mockImplementation(() => {});
    await tela.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    const chamadas = () => (Alert.alert as jest.Mock).mock.calls.filter((c) => c[0] === 'Enviar aposta');
    expect(chamadas()).toHaveLength(1);
    const [, texto, botoes, opcoes] = chamadas()[0];
    const responder = (rotulo: string) =>
      act(async () => botoes.find((b: any) => b.text === rotulo).onPress());
    return { texto, opcoes, responder, chamadas };
  }

  it('mostra o total como estimativa, depois da validação e antes de criar a venda', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    const { texto, responder } = await abrirDialogo(renderPreview());
    expect(texto).toContain('Total estimado: R$ 10,00');
    expect(texto).toContain('O valor oficial é o do comprovante');
    expect(svc.validarBilhete).toHaveBeenCalledTimes(1);
    expect(svc.iniciarVenda).not.toHaveBeenCalled();

    await responder('Enviar');
    expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
  });

  it('cancelar ou fechar não cria venda, mantém o carrinho e deixa tentar de novo', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    const tela = renderPreview();
    const { responder } = await abrirDialogo(tela);
    await responder('Cancelar');
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
    expect(mockCarrinho.removerItem).not.toHaveBeenCalled();

    (Alert.alert as jest.Mock).mockClear();
    const segundo = await abrirDialogo(tela);
    await act(async () => segundo.opcoes.onDismiss());
    expect(svc.iniciarVenda).not.toHaveBeenCalled();

    (Alert.alert as jest.Mock).mockClear();
    const terceiro = await abrirDialogo(tela);
    await terceiro.responder('Enviar');
    expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
  });

  it('toque duplo e outra tela aberta: um diálogo e uma venda só', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 99 } });
    const tela = renderPreview();
    const { responder, chamadas } = await abrirDialogo(tela);
    fireEvent.press(tela.getByTestId('confirmar-aposta'));
    const outra = renderPreview();
    await outra.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(outra.getByTestId('confirmar-aposta'));
    });
    expect(chamadas()).toHaveLength(1);
    expect(Alert.alert).toHaveBeenCalledWith('Aguarde', expect.any(String));

    await responder('Enviar');
    await responder('Enviar');
    expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
  });

  it('operador trocado com o diálogo aberto: confirmar não vende', async () => {
    let ativa = true;
    mockCarrinho.capturarSessao.mockReturnValue(() => ativa);
    const { responder } = await abrirDialogo(renderPreview());
    ativa = false;
    await responder('Enviar');
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });

  it('pré-validação recusada não chega ao diálogo', async () => {
    svc.validarBilhete.mockResolvedValue({
      valido: false, total_bilhete: 0, erro_geral: null,
      erros: [{ indice: 0, sorteio_id: 11, modalidade_id: 2, mensagem: 'O valor mínimo por aposta é R$ 20,00.' }],
    });
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    expect(await tela.findByText(/valor mínimo por aposta/)).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalledWith('Enviar aposta', expect.anything(), expect.anything(), expect.anything());
  });
});

describe('PreviewScreen — carrinho vazio e cargas lentas (A30, A38)', () => {
  const INSTANTANEO = {
    ...ITEM,
    id_interno: 'i1',
    filtro_banca: 5,
    modalidade: { id: 22, nome: 'Milhar Instantânea', sigla: 'MINST', digitos: 4, qtd_premios: 5 },
  };
  const QUININHA = {
    ...ITEM,
    id_interno: 'q1',
    filtro_banca: 2,
    modalidade: { id: 5, nome: 'Quininha 13', sigla: 'QUI', digitos: 2 },
  };
  const pendurada = () => new Promise<never>(() => {});
  const trocarItens = (tela: ReturnType<typeof renderPreview>, itens: unknown[]) => {
    mockCarrinho.itens = itens as any[];
    tela.rerender(<PreviewScreen />);
  };
  const esperarNeutro = (tela: ReturnType<typeof renderPreview>) => {
    expect(tela.getByText('Nenhuma aposta no carrinho.')).toBeTruthy();
    expect(tela.queryByText('Sorteios Disponíveis')).toBeNull();
    expect(tela.queryByTestId('aviso-instantaneo')).toBeNull();
    expect(tela.queryByText('Multiplicador')).toBeNull();
    expect(tela.queryByText('Registrando...')).toBeNull();
    expect(tela.getByText('Confirmar e Enviar')).toBeTruthy();
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();
  };

  it('aberto vazio: estado neutro, sem buscar sorteios', async () => {
    svc.listarDatasSorteio.mockImplementation(pendurada);
    mockCarrinho.itens = [];
    const tela = renderPreview();
    await act(async () => {});

    esperarNeutro(tela);
    expect(svc.listarDatasSorteio).not.toHaveBeenCalled();
  });

  it('remover o último item instantâneo com rede lenta não mostra JB nem "Registrando..."', async () => {
    svc.listarDatasSorteio.mockImplementation(pendurada);
    mockCarrinho.itens = [INSTANTANEO];
    const tela = renderPreview();
    await tela.findByTestId('aviso-instantaneo');

    trocarItens(tela, []);
    await act(async () => {});

    esperarNeutro(tela);
    expect(svc.listarDatasSorteio).not.toHaveBeenCalled();
  });

  it('carga lenta de datas ou de extrações bloqueia a venda sem dizer "Registrando..."', async () => {
    let entregarDatas: (v: string[]) => void = () => {};
    svc.listarDatasSorteio.mockReturnValue(new Promise((r) => (entregarDatas = r)));
    svc.listarExtracoes.mockImplementation(pendurada);
    const tela = renderPreview();
    await act(async () => {});
    expect(tela.queryByText('Registrando...')).toBeNull();
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();

    await act(async () => entregarDatas([HOJE]));

    expect(svc.listarExtracoes).toHaveBeenCalledTimes(1);
    expect(tela.queryByText('Registrando...')).toBeNull();
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('datas atrasadas do jogo anterior não substituem as do jogo atual', async () => {
    let entregarJB: (v: string[]) => void = () => {};
    svc.listarDatasSorteio.mockImplementation((jogo: number) =>
      jogo === 1 ? new Promise((r) => (entregarJB = r)) : Promise.resolve(['2026-11-17']),
    );
    const tela = renderPreview();
    await act(async () => {});

    trocarItens(tela, []);
    trocarItens(tela, [QUININHA]);
    await tela.findByText('Extração PT 10:40');
    await act(async () => entregarJB([HOJE]));

    expect(tela.getByTestId('botao-data-sorteio')).toHaveTextContent('17/11/2026', { exact: false });
    expect(svc.listarExtracoes.mock.calls).toEqual([['2026-11-17', 2]]);
  });

  it('erro atrasado das datas do jogo anterior não vira aviso', async () => {
    let falharJB: (e: Error) => void = () => {};
    svc.listarDatasSorteio.mockReturnValue(new Promise((_r, falhar) => (falharJB = falhar)));
    const tela = renderPreview();
    await act(async () => {});

    trocarItens(tela, [INSTANTANEO]);
    await act(async () => falharJB(new Error('Sem conexão')));

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(tela.getByTestId('confirmar-aposta')).not.toBeDisabled();
  });

  it('trocar de jogo com a tela aberta descarta os sorteios marcados do jogo anterior', async () => {
    svc.listarExtracoes.mockImplementation(async (_data: string, jogo: number) => (jogo === 1 ? [EXT_A] : [EXT_B]));
    const tela = renderPreview();
    await tela.findByTestId('selecionado-11');

    trocarItens(tela, [QUININHA]);

    expect(await tela.findByTestId('selecionado-12')).toBeTruthy();
    expect(tela.queryByTestId('selecionado-11')).toBeNull();
  });

  it('venda em curso bloqueia o segundo toque e "Registrando..." some após a recusa, mesmo com datas lentas', async () => {
    let concluir: (v: unknown) => void = () => {};
    svc.iniciarVenda.mockReturnValue(new Promise((r) => (concluir = r)));
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    svc.listarDatasSorteio.mockImplementation(pendurada);

    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    expect(tela.getByText('Registrando...')).toBeTruthy();
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();

    await act(async () => concluir({ status: 'recusada', mensagem: 'Sorteio encerrado' }));

    expect(svc.iniciarVenda).toHaveBeenCalledTimes(1);
    expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', 'Sorteio encerrado');
    expect(tela.queryByText('Registrando...')).toBeNull();
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('item do mesmo jogo que volta ao carrinho vazio espera a releitura dos sorteios', async () => {
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    trocarItens(tela, []);
    let entregarDatas: (v: string[]) => void = () => {};
    svc.listarDatasSorteio.mockReturnValue(new Promise((r) => (entregarDatas = r)));
    svc.listarExtracoes.mockImplementation(pendurada);

    trocarItens(tela, [ITEM]);
    await act(async () => {});
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();
    expect(svc.listarExtracoes).toHaveBeenCalledTimes(1);

    await act(async () => entregarDatas([HOJE]));
    expect(svc.listarExtracoes).toHaveBeenCalledTimes(2);
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('voltar à primeira data antes de a segunda carregar espera a releitura', async () => {
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    svc.listarExtracoes.mockImplementation(pendurada);

    for (const data of ['2026-11-17', HOJE]) {
      fireEvent.press(tela.getByTestId('botao-data-sorteio'));
      fireEvent.press(tela.getByTestId(`escolher-${data}`));
    }
    await act(async () => {});

    expect(tela.queryByText('Nenhuma extração aberta para esta data.')).toBeNull();
    expect(tela.getByTestId('confirmar-aposta')).toBeDisabled();
  });

  it('releitura que falha após a recusa mantém a lista de extrações da mesma data', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'recusada', mensagem: 'Sorteio encerrado' });
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    svc.listarDatasSorteio.mockRejectedValue(new Error('Sem conexão'));
    svc.listarExtracoes.mockRejectedValue(new Error('Sem conexão'));

    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });

    expect(await tela.findByText('Extração PT 10:40')).toBeTruthy();
    expect(tela.queryByText('Registrando...')).toBeNull();
  });

  it('repetir com a releitura falhando mantém a lista de extrações da mesma data', async () => {
    const tela = renderPreview();
    await tela.findByText('Extração PT 10:40');
    svc.listarDatasSorteio.mockRejectedValue(new Error('Sem conexão'));
    svc.listarExtracoes.mockRejectedValue(new Error('Sem conexão'));

    trocarItens(tela, []);
    trocarItens(tela, [ITEM]);

    expect(await tela.findByText('Extração PT 10:40')).toBeTruthy();
  });

  it('venda pendente pode ser resolvida enquanto as datas carregam', async () => {
    svc.listarDatasSorteio.mockImplementation(pendurada);
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ chave: 'k1', itens: [ITEM], payload: { data: {} } });
    const tela = renderPreview();

    expect(await tela.findByTestId('reenviar-venda')).not.toBeDisabled();
  });
});

describe('meio de pagamento', () => {
  const vendaPix = {
    chave: 'v-pix-00000001',
    dono: { banca: 'b', vendedor_id: 1, terminal_id: 7 },
    payload: { data: { terminal_id: 7, jogos: [], chave_idempotencia: 'v-pix-00000001', meio_pagamento: 'PIX' } },
    itens: [ITEM],
    em: 1,
    totalEstimado: 10,
  };
  const cobranca = {
    chave_idempotencia: vendaPix.chave, situacao: 'aguardando', valor: 10, url: 'https://checkout.infinitepay.io/x',
    segundos_restantes: 300, motivo: null,
  };
  const pronto = async (tela: any) => {
    await waitFor(() => tela.getByTestId('extracao-11-check'));
    await waitFor(() => expect(tela.getByTestId('confirmar-aposta').props.accessibilityState?.disabled).toBeFalsy());
    await act(async () => { fireEvent.press(tela.getByTestId('confirmar-aposta')); });
  };

  it('um meio só: pula o modal e informa qual será usado', async () => {
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 5 } });
    const tela = renderPreview();
    await pronto(tela);
    await waitFor(() => expect(svc.iniciarVenda).toHaveBeenCalled());
    expect(svc.iniciarVenda.mock.calls[0][0].data.meio_pagamento).toBe('DINHEIRO');
    expect(Alert.alert.mock.calls[0][1]).toContain('Pagamento: Dinheiro');
    expect(tela.queryByTestId('pagar-DINHEIRO')).toBeNull();
  });

  it('nenhum meio liberado, ou total abaixo do mínimo do único: bloqueia a venda', async () => {
    PagamentoService.listarMeios.mockResolvedValue([]);
    const tela = renderPreview();
    await pronto(tela);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Venda bloqueada', expect.stringContaining('Nenhum meio')));

    PagamentoService.listarMeios.mockResolvedValue([{ ...PIX, valor_minimo: 50 }]);
    await act(async () => { fireEvent.press(tela.getByTestId('confirmar-aposta')); });
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Venda bloqueada', expect.stringContaining('mínimo')));
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });

  it('falha ao ler os meios não vende', async () => {
    PagamentoService.listarMeios.mockRejectedValue(new Error('sem rede'));
    const tela = renderPreview();
    await pronto(tela);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro ao Registrar', 'sem rede'));
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });

  it('dois meios: voltar não vende; Pix abre a espera e o bilhete pago mostra o pule', async () => {
    PagamentoService.listarMeios.mockResolvedValue([DINHEIRO, PIX]);
    svc.iniciarVenda.mockResolvedValue({ status: 'aguardando-pix', venda: vendaPix, cobranca });
    PagamentoService.consultarPix.mockResolvedValue({ ...cobranca, situacao: 'paga', bilhete: { jb_id: 77 } });
    const tela = renderPreview();
    await pronto(tela);
    const voltar = await tela.findByTestId('pagar-cancelar');
    await act(async () => { fireEvent.press(voltar); });
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
    expect(tela.queryByTestId('pagar-PIX')).toBeNull();

    // Tecla voltar do Android no modal.
    await act(async () => { fireEvent.press(tela.getByTestId('confirmar-aposta')); });
    await tela.findByTestId('pagar-PIX');
    await act(async () => { tela.UNSAFE_getAllByType(Modal).find((m: any) => m.props.visible).props.onRequestClose(); });
    expect(tela.queryByTestId('pagar-PIX')).toBeNull();
    expect(svc.iniciarVenda).not.toHaveBeenCalled();

    await act(async () => { fireEvent.press(tela.getByTestId('confirmar-aposta')); });
    const pagarPix = await tela.findByTestId('pagar-PIX');
    await act(async () => { fireEvent.press(pagarPix); });
    expect(svc.iniciarVenda.mock.calls[0][0].data.meio_pagamento).toBe('PIX');
    expect(await tela.findByTestId('pix-situacao')).toBeTruthy();
    expect(await tela.findByText('PULE 77')).toBeTruthy();
    expect(mockCarrinho.removerItem).toHaveBeenCalledWith('a1');
    expect(limparVendaPendente).toHaveBeenCalledWith(vendaPix);
  });

  it('sair da tela durante a escolha ou a consulta dos meios solta a trava da venda', async () => {
    let responder;
    PagamentoService.listarMeios.mockReturnValueOnce(new Promise((r) => { responder = r; }));
    const consultando = renderPreview();
    await pronto(consultando);
    consultando.unmount();
    await act(async () => { responder([DINHEIRO, PIX]); });

    PagamentoService.listarMeios.mockResolvedValue([DINHEIRO, PIX]);
    const escolhendo = renderPreview();
    await pronto(escolhendo);
    await escolhendo.findByTestId('pagar-PIX');
    escolhendo.unmount();

    const tela = renderPreview();
    await pronto(tela);
    const voltar = await tela.findByTestId('pagar-cancelar');
    await act(async () => { fireEvent.press(voltar); });
    expect(Alert.alert).not.toHaveBeenCalledWith('Aguarde', expect.any(String));
    expect(svc.iniciarVenda).not.toHaveBeenCalled();
  });

  it('o mínimo do Pix usa o total do servidor, não a estimativa', async () => {
    PagamentoService.listarMeios.mockResolvedValue([DINHEIRO, PIX]);
    mockCarrinho.getTotalEstimado.mockReturnValue(0.99);
    svc.validarBilhete.mockResolvedValue({ valido: true, total_bilhete: 1, erro_geral: null, erros: [] });
    const tela = renderPreview();
    await pronto(tela);
    expect(await tela.findByTestId('pagar-PIX')).toBeTruthy();
    await act(async () => { fireEvent.press(tela.getByTestId('pagar-cancelar')); });
  });

  it('bilhete cancelado pela banca antes da resposta não vira pule', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(vendaPix);
    svc.enviarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 77, cancelado: 'S' } });
    const tela = renderPreview();
    const continuar = await tela.findByTestId('reenviar-venda');
    await act(async () => { fireEvent.press(continuar); });
    expect(Alert.alert).toHaveBeenCalledWith('Bilhete cancelado', expect.any(String));
    expect(tela.queryByText('PULE 77')).toBeNull();
    expect(mockCarrinho.removerItem).toHaveBeenCalledWith('a1');
  });

  it('Pix pendente ao abrir a tela: continua a cobrança e cancelar devolve as apostas', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(vendaPix);
    svc.enviarVenda.mockResolvedValue({
      status: 'aguardando-pix', venda: vendaPix, cobranca: { ...cobranca, situacao: 'estorno', url: null, motivo: 'Pago com cartão' },
    });
    svc.resolverPendente.mockResolvedValue({ status: 'nao-registrada', venda: vendaPix });
    mockCarrinho.restaurarItens.mockReturnValue(true);
    const tela = renderPreview();
    expect(await tela.findByText('Pix em aberto')).toBeTruthy();
    expect(tela.queryByTestId('verificar-venda')).toBeNull();
    await act(async () => { fireEvent.press(tela.getByTestId('reenviar-venda')); });
    expect((await tela.findByTestId('pix-motivo')).props.children).toContain('Pago com cartão');
    await act(async () => { fireEvent.press(tela.getByTestId('cancelar-pix')); });
    await waitFor(() => expect(tela.queryByTestId('pix-situacao')).toBeNull());
    expect(mockCarrinho.restaurarItens).toHaveBeenCalledWith([ITEM]);
    expect(Alert.alert).toHaveBeenCalledWith('Venda não registrada', expect.stringContaining('Pix foi encerrada'));
  });

  it('fechar a espera mantém a venda pendente', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue(vendaPix);
    svc.enviarVenda.mockResolvedValue({ status: 'aguardando-pix', venda: vendaPix, cobranca });
    PagamentoService.consultarPix.mockResolvedValue(cobranca);
    const tela = renderPreview();
    const continuar = await tela.findByTestId('reenviar-venda');
    await act(async () => { fireEvent.press(continuar); });
    await tela.findByTestId('pix-situacao');
    await act(async () => { tela.UNSAFE_getAllByType(Modal).find((m: any) => m.props.visible).props.onRequestClose(); });
    expect(tela.queryByTestId('pix-situacao')).toBeNull();
    expect(tela.getByText('Pix em aberto')).toBeTruthy();
  });
});
