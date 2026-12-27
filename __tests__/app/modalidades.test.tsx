// @ts-nocheck
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import ModalidadesScreen from '@/app/aposta/modalidades';
import { ApostaService } from '@/services/apostaService';
import { RelatorioService } from '@/services/relatorioService';
import * as Carrinho from '@/context/CarrinhoContext';
import { FlatList } from 'react-native';

jest.mock('@/services/apostaService', () => ({
  ApostaService: {
    listarModalidades: jest.fn(),
  },
}));

jest.mock('@/services/relatorioService', () => ({
  RelatorioService: {
    situacaoFechamento: jest.fn(() =>
      Promise.resolve({ data: '2026-11-29', fechado: false, fechado_em: null, ja_fechado: false }),
    ),
  },
}));

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
  useNavigation: jest.fn(() => ({
    setOptions: jest.fn(),
  })),
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: (props: { name: string; testID?: string }) =>
      React.createElement(Text, { testID: props.testID || `icon-${props.name}` }, props.name),
  };
});

const mockModalidades = [
  { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4, ativa: true, filtro_banca: 1 },
  { id: 4, nome: 'CENTENA', sigla: 'C', digitos: 3, ativa: false, filtro_banca: 1 },
  { id: 6, nome: 'GRUPO', sigla: 'G', digitos: 2, ativa: true, filtro_banca: 1 },
  {
    id: 8,
    nome: 'Duque de Grupo',
    sigla: 'DG1/5',
    digitos: 5,
    qtd_colocacao_premio: 2,
    ativa: true,
    filtro_banca: 1,
  },
  { id: 9, nome: 'Milhar Invertida', sigla: 'MI', digitos: 10, ativa: true, filtro_banca: 1 },
  { id: 22, nome: 'Bilhetinho', sigla: 'BIL', digitos: 4, ativa: true, filtro_banca: 1 },
];

describe('ModalidadesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderScreen = () => {
    return render(
      <Carrinho.CarrinhoProvider>
        <ModalidadesScreen />
      </Carrinho.CarrinhoProvider>,
    );
  };

  it('avisa quando o dia já está fechado (o backend é quem bloqueia a venda)', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([]);
    (RelatorioService.situacaoFechamento as jest.Mock).mockResolvedValueOnce({
      data: '2026-11-29',
      fechado: true,
      fechado_em: '2026-11-29 18:05:33',
      ja_fechado: true,
    });

    const { findByTestId, getByText } = renderScreen();

    expect(await findByTestId('aviso-dia-fechado')).toBeTruthy();
    expect(getByText(/Dia 29\/11\/2026 fechado/)).toBeTruthy();
  });

  it('sem aviso com o dia aberto ou se a consulta falhar', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([]);
    (RelatorioService.situacaoFechamento as jest.Mock).mockRejectedValueOnce(new Error('offline'));

    const { queryByTestId, findByText } = renderScreen();
    await findByText('Nenhuma modalidade cadastrada encontrada.');

    expect(queryByTestId('aviso-dia-fechado')).toBeNull();
  });

  it('exibe indicador de loading inicialmente', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockReturnValue(new Promise(() => {}));

    const { getByTestId } = renderScreen();

    expect(getByTestId('loading-indicator')).toBeTruthy();
  });

  it('lista as modalidades retornadas do backend com filtro_banca = 1', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);

    const { getByText, queryByTestId } = renderScreen();

    await waitFor(() => {
      expect(queryByTestId('loading-indicator')).toBeNull();
      // Primeiro render do arquivo: com a suíte inteira em paralelo passa do 1 s padrão.
    }, { timeout: 10000 });

    expect(ApostaService.listarModalidades).toHaveBeenCalledWith(1);
    expect(getByText('MILHAR')).toBeTruthy();
    expect(getByText('4 dígitos')).toBeTruthy();
    expect(getByText('CENTENA')).toBeTruthy();
    expect(getByText('3 dígitos')).toBeTruthy();
    expect(getByText('GRUPO')).toBeTruthy();
    expect(getByText('Grupo de 01 a 25')).toBeTruthy();
    expect(getByText('2 grupos')).toBeTruthy();
    expect(getByText('4 a 10 dígitos')).toBeTruthy();
    expect(getByText('Indisponível no app')).toBeTruthy();
  });

  it('navega para /aposta/palpites com parametros ao clicar em modalidade ativa', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);

    const { getByTestId } = renderScreen();

    await waitFor(() => {
      expect(getByTestId('modalidade-card-2')).toBeTruthy();
    });

    fireEvent.press(getByTestId('modalidade-card-2'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/aposta/palpites',
      params: {
        modalidadeId: '2',
        modalidadeNome: 'MILHAR',
        modalidadeSigla: 'M',
        digitos: '4',
        qtdColocacao: '1',
      },
    });
  });

  it('repassa qtd_colocacao_premio para duque e terno', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);

    const { getByTestId } = renderScreen();
    await waitFor(() => expect(getByTestId('modalidade-card-8')).toBeTruthy());

    fireEvent.press(getByTestId('modalidade-card-8'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/aposta/palpites',
      params: expect.objectContaining({ modalidadeSigla: 'DG1/5', digitos: '5', qtdColocacao: '2' }),
    });
  });

  it('repassa qtd_max_palpites no JB comum, sem os params do instantâneo', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce([
      { id: 33, nome: 'Milhar', sigla: 'M', digitos: 4, ativa: true, qtd_max_palpites: 20 },
    ]);

    const { findByTestId } = renderScreen();
    fireEvent.press(await findByTestId('modalidade-card-33'));

    const { params } = (router.push as jest.Mock).mock.calls[0][0];
    expect(params).toMatchObject({ modalidadeSigla: 'M', maxPalpites: '20' });
    expect(params).not.toHaveProperty('filtroBanca');
  });

  it('repassa palpitesCotados quando a modalidade tem palpites cotados', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce([
      {
        id: 2,
        nome: 'MILHAR',
        sigla: 'M',
        digitos: 4,
        ativa: true,
        filtro_banca: 1,
        palpites_cotados: [{ palpite: '1234', cotacao: 50 }],
      },
    ]);

    const { getByTestId } = renderScreen();
    await waitFor(() => expect(getByTestId('modalidade-card-2')).toBeTruthy());

    fireEvent.press(getByTestId('modalidade-card-2'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/aposta/palpites',
      params: expect.objectContaining({
        palpitesCotados: JSON.stringify([{ palpite: '1234', cotacao: 50 }]),
      }),
    });
  });

  it('nao navega para modalidade ativa sem fluxo no app (bilhetinho)', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);

    const { getByTestId } = renderScreen();
    await waitFor(() => expect(getByTestId('modalidade-card-22')).toBeTruthy());

    fireEvent.press(getByTestId('modalidade-card-22'));

    expect(router.push).not.toHaveBeenCalled();
  });

  it('nao navega ao clicar em modalidade inativa', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);

    const { getByTestId } = renderScreen();

    await waitFor(() => {
      expect(getByTestId('modalidade-card-4')).toBeTruthy();
    });

    fireEvent.press(getByTestId('modalidade-card-4'));

    expect(router.push).not.toHaveBeenCalled();
  });

  it('exibe mensagem de erro e botao de tentar novamente em caso de falha', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockRejectedValueOnce(
      new Error('Erro de conexao'),
    );

    const { getByTestId, getByText } = renderScreen();

    await waitFor(() => {
      expect(getByTestId('error-container')).toBeTruthy();
    });

    expect(getByText('Erro de conexao')).toBeTruthy();

    // Simula retry com sucesso
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);
    fireEvent.press(getByTestId('retry-button'));

    await waitFor(() => {
      expect(getByText('MILHAR')).toBeTruthy();
    });
  });

  it('configura o botao do carrinho no header com navegacao para preview', async () => {
    let setOptionsCallback: any;
    (useNavigation as jest.Mock).mockReturnValue({
      setOptions: jest.fn((options) => {
        setOptionsCallback = options;
      }),
    });

    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);

    const { getByText } = renderScreen();

    await waitFor(() => {
      expect(getByText('MILHAR')).toBeTruthy();
    });

    expect(setOptionsCallback).toBeDefined();
    expect(setOptionsCallback.headerRight).toBeDefined();

    const HeaderRight = setOptionsCallback.headerRight;
    const { getByTestId } = render(<HeaderRight />);

    fireEvent.press(getByTestId('cart-button'));
    expect(router.push).toHaveBeenCalledWith('/aposta/preview');
  });

  it('falha sem mensagem usa o texto padrão', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockRejectedValueOnce('sem rede');
    const { findByText } = renderScreen();
    expect(await findByText('Erro ao carregar modalidades.')).toBeTruthy();
  });

  it('atualização que falha mantém a lista já carregada', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(mockModalidades);
    const { findByText, getByText, queryByTestId, UNSAFE_getByType } = renderScreen();
    await findByText('MILHAR');

    (ApostaService.listarModalidades as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      UNSAFE_getByType(FlatList).props.refreshControl.props.onRefresh();
    });

    expect(ApostaService.listarModalidades).toHaveBeenCalledTimes(2);
    expect(getByText('MILHAR')).toBeTruthy();
    expect(queryByTestId('error-container')).toBeNull();
    expect(UNSAFE_getByType(FlatList).props.refreshControl.props.refreshing).toBe(false);
  });

  it('mostra no carrinho a quantidade de itens', async () => {
    const setOptions = jest.fn();
    (useNavigation as jest.Mock).mockReturnValue({ setOptions });
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce([]);
    const carrinho = jest.spyOn(Carrinho, 'useCarrinho').mockReturnValue({ itensQuantidade: 3 });
    try {
      const { findByText } = renderScreen();
      await findByText('Nenhuma modalidade cadastrada encontrada.');
      const HeaderRight = setOptions.mock.calls.at(-1)[0].headerRight;
      expect(render(<HeaderRight />).getByText('3')).toBeTruthy();
    } finally {
      carrinho.mockRestore();
    }
  });

  describe('jogo instantâneo (filtroBanca 5)', () => {
    const instantaneas = [
      { id: 22, nome: 'Milhar Instantânea', sigla: 'MINST', digitos: 4, ativa: true, filtro_banca: 5, qtd_colocacao_premio: 1, qtd_premios: 5, qtd_max_palpites: 10 },
      { id: 40, nome: 'Grupo Instantâneo', sigla: 'GINST', digitos: 2, ativa: true, filtro_banca: 5, qtd_colocacao_premio: 1, qtd_premios: 3, qtd_max_palpites: null },
    ];

    beforeEach(() => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ filtroBanca: '5' });
    });
    afterEach(() => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({});
    });

    it('lista as modalidades do filtro 5 com o título do jogo', async () => {
      (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(instantaneas);
      const setOptions = jest.fn();
      (useNavigation as jest.Mock).mockReturnValue({ setOptions });

      const { findByTestId } = renderScreen();
      await findByTestId('modalidade-card-22');

      expect(ApostaService.listarModalidades).toHaveBeenCalledWith(5);
      expect(setOptions).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mod. Instantânea' }));
    });

    it('repassa filtroBanca, qtdPremios e maxPalpites para os palpites', async () => {
      (ApostaService.listarModalidades as jest.Mock).mockResolvedValueOnce(instantaneas);

      const { findByTestId, getByTestId } = renderScreen();
      fireEvent.press(await findByTestId('modalidade-card-22'));

      expect(router.push).toHaveBeenCalledWith({
        pathname: '/aposta/palpites',
        params: expect.objectContaining({ modalidadeSigla: 'MINST', filtroBanca: '5', qtdPremios: '5', maxPalpites: '10' }),
      });

      fireEvent.press(getByTestId('modalidade-card-40'));
      const params = (router.push as jest.Mock).mock.calls[1][0].params;
      expect(params).toMatchObject({ filtroBanca: '5', qtdPremios: '3' });
      expect(params).not.toHaveProperty('maxPalpites');
    });
  });
});
