// @ts-nocheck
import { fireEvent, render } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import PremiosScreen from '../../app/aposta/premios';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissAll: jest.fn(),
  },
  useLocalSearchParams: jest.fn(() => ({})),
}));

const adicionarItens = jest.fn();
jest.mock('@/context/CarrinhoContext', () => ({
  useCarrinho: () => ({ adicionarItens: mockAdicionarItens() }),
}));
// indireção para o mock enxergar a fn declarada acima
function mockAdicionarItens() {
  return adicionarItens;
}

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: (props: { name: string; testID?: string }) =>
      React.createElement(Text, { testID: props.testID || `icon-${props.name}` }, props.name),
  };
});

const baseParams = {
  modalidadeId: '6',
  modalidadeNome: 'GRUPO',
  modalidadeSigla: 'G',
  digitos: '2',
  palpites: JSON.stringify(['12']),
};

const setParams = (params: Record<string, unknown>) =>
  (useLocalSearchParams as jest.Mock).mockReturnValue(params);

describe('PremiosScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('usa os digitos recebidos por param, nao 4 fixo', () => {
    // Regressao: o item ia para o carrinho sempre com digitos: 4.
    setParams(baseParams);

    const { getByText, getByPlaceholderText } = render(<PremiosScreen />);

    // O botao so habilita com valor > 0.
    fireEvent.changeText(getByPlaceholderText('0,00'), '2,00');
    fireEvent.press(getByText('Adicionar ao Carrinho'));

    expect(adicionarItens).toHaveBeenCalledWith([
      expect.objectContaining({
        palpites: ['12'],
        modalidade: expect.objectContaining({
          id: 6,
          sigla: 'G',
          nome: 'GRUPO',
          digitos: 2,
        }),
      }),
    ]);
  });

  it('nao quebra com palpites malformado e mostra estado de erro', () => {
    // Regressao: JSON.parse sem guarda derrubava a tela durante o render.
    setParams({ ...baseParams, palpites: '{{{' });

    expect(() => render(<PremiosScreen />)).not.toThrow();
    const { getByTestId } = render(<PremiosScreen />);
    expect(getByTestId('premios-sem-palpites')).toBeTruthy();
  });

  it('nao quebra quando palpites vem repetido como array na URL', () => {
    setParams({ ...baseParams, palpites: [JSON.stringify(['12']), 'lixo'] });

    expect(() => render(<PremiosScreen />)).not.toThrow();
  });

  it('chama apenas dismissAll ao adicionar, sem push duplicado', () => {
    // Regressao: dismissAll + push empilhava uma segunda copia de modalidades.
    setParams(baseParams);

    const { getByText, getByPlaceholderText } = render(<PremiosScreen />);
    fireEvent.changeText(getByPlaceholderText('0,00'), '2,00');
    fireEvent.press(getByText('Adicionar ao Carrinho'));

    expect(router.dismissAll).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('duque de grupo usa a janela fixa da modalidade e nao multiplica pelas colocacoes', () => {
    setParams({
      modalidadeId: '8',
      modalidadeNome: 'Duque de Grupo',
      modalidadeSigla: 'DG1/5',
      digitos: '5',
      qtdColocacao: '2',
      palpites: JSON.stringify(['05x12', '01x02']),
    });

    const { getByTestId, getByText, queryByText, getByPlaceholderText } = render(<PremiosScreen />);

    expect(getByTestId('janela-fixa')).toBeTruthy();
    expect(queryByText(/Selecione os Prêmios/)).toBeNull();
    expect(queryByText('Rateado')).toBeNull();

    fireEvent.changeText(getByPlaceholderText('0,00'), '2,00');
    // 2 palpites × R$ 2,00; a janela 1º ao 5º não multiplica (ApostaValorCalculator).
    expect(getByText('R$ 4,00')).toBeTruthy();

    fireEvent.press(getByText('Adicionar ao Carrinho'));
    expect(adicionarItens).toHaveBeenCalledWith([
      expect.objectContaining({
        palpites: ['05x12', '01x02'],
        colocacao_inicial: 1,
        colocacao_final: 5,
        bitT_rateado: false,
        total_item: 4,
        modalidade: expect.objectContaining({ sigla: 'DG1/5', qtd_colocacao_premio: 2 }),
      }),
    ]);
  });

  it('janela fixa vem da sigla (DG1/2 = 1º ao 2º)', () => {
    setParams({
      modalidadeId: '16',
      modalidadeNome: 'Duque de Grupo 1/2',
      modalidadeSigla: 'DG1/2',
      digitos: '5',
      qtdColocacao: '2',
      palpites: JSON.stringify(['05x12']),
    });

    const { getByTestId } = render(<PremiosScreen />);

    expect(getByTestId('janela-fixa').props.children.join('')).toContain('1º ao 2º');
  });

  describe('intervalo de prêmios e valores', () => {
    const milhar = {
      modalidadeId: '2',
      modalidadeNome: 'MILHAR',
      modalidadeSigla: 'M',
      digitos: '4',
      palpites: JSON.stringify(['1234']),
    };

    it('seleção de prêmios fica contígua e nunca fica vazia', () => {
      setParams(milhar);
      const { getByText } = render(<PremiosScreen />);

      fireEvent.press(getByText('4'));
      expect(getByText('Do 1º ao 4º prêmio.')).toBeTruthy();

      // Desmarcar a ponta encolhe o intervalo; desmarcar tudo volta ao 1º.
      fireEvent.press(getByText('1'));
      expect(getByText('Do 2º ao 4º prêmio.')).toBeTruthy();

      fireEvent.press(getByText('4'));
      fireEvent.press(getByText('3'));
      fireEvent.press(getByText('2'));
      expect(getByText('Do 1º ao 1º prêmio.')).toBeTruthy();
    });

    const RESETAR = 'Resetar intervalos e valores';

    it('Resetar só aparece com intervalo adicionado e some ao remover o último', () => {
      setParams(milhar);
      const { getByText, getByPlaceholderText, getByTestId, queryByLabelText } = render(<PremiosScreen />);
      expect(queryByLabelText(/resetar/i)).toBeNull();

      // Seleção e valor digitado, sem intervalo adicionado, ainda não mostram a ação.
      fireEvent.press(getByText('3'));
      fireEvent.changeText(getByPlaceholderText('0,00'), '1');
      expect(queryByLabelText(/resetar/i)).toBeNull();

      fireEvent.press(getByText('Adicionar Intervalo'));
      expect(queryByLabelText(RESETAR)).toBeTruthy();

      fireEvent.press(getByTestId('icon-trash-outline'));
      expect(queryByLabelText(/resetar/i)).toBeNull();
    });

    it('Resetar limpa os dois intervalos, o valor, o modo e a seleção, sem tocar no carrinho', () => {
      setParams(milhar);
      const { getByText, getByPlaceholderText, getByLabelText, getAllByTestId, queryByText, queryByTestId, UNSAFE_getByType } =
        render(<PremiosScreen />);
      const { Switch } = require('react-native');

      fireEvent.press(getByText('3'));
      fireEvent.changeText(getByPlaceholderText('0,00'), '1,50');
      fireEvent.press(getByText('Adicionar Intervalo'));
      fireEvent(UNSAFE_getByType(Switch), 'valueChange', true);
      fireEvent.changeText(getByPlaceholderText('0,00'), '2');
      fireEvent.press(getByText('Adicionar Intervalo'));
      expect(getAllByTestId('icon-trash-outline')).toHaveLength(2);
      expect(getByText('R$ 6,50')).toBeTruthy();
      // Terceiro valor digitado e ainda não adicionado.
      fireEvent.changeText(getByPlaceholderText('0,00'), '9');

      fireEvent.press(getByLabelText(RESETAR));

      expect(queryByText('Intervalos Adicionados:')).toBeNull();
      expect(queryByTestId('icon-trash-outline')).toBeNull();
      expect(getByPlaceholderText('0,00').props.value).toBe('');
      expect(UNSAFE_getByType(Switch).props.value).toBe(false);
      expect(getByText('Do 1º ao 1º prêmio.')).toBeTruthy();
      expect(getByText('R$ 0,00')).toBeTruthy();
      fireEvent.press(getByText('Adicionar ao Carrinho'));
      expect(adicionarItens).not.toHaveBeenCalled();
      expect(router.dismissAll).not.toHaveBeenCalled();

      // Recomeçar envia só o que veio depois do Resetar.
      fireEvent.changeText(getByPlaceholderText('0,00'), '4');
      fireEvent.press(getByText('Adicionar ao Carrinho'));
      expect(adicionarItens).toHaveBeenCalledTimes(1);
      expect(adicionarItens.mock.calls[0][0]).toEqual([
        expect.objectContaining({ colocacao_inicial: 1, colocacao_final: 1, valor_palpite: 4, bitT_rateado: false }),
      ]);
    });

    it('Resetar na janela fixa limpa os intervalos e mantém as colocações da modalidade', () => {
      setParams({
        modalidadeId: '8',
        modalidadeNome: 'Duque de Grupo',
        modalidadeSigla: 'DG1/5',
        digitos: '5',
        qtdColocacao: '2',
        palpites: JSON.stringify(['05x12']),
      });
      const { getByText, getByPlaceholderText, getByLabelText, queryByLabelText, queryByText } = render(<PremiosScreen />);
      expect(queryByLabelText(/resetar/i)).toBeNull();

      fireEvent.changeText(getByPlaceholderText('0,00'), '2');
      fireEvent.press(getByText('Adicionar Intervalo'));
      fireEvent.press(getByLabelText(RESETAR));
      expect(queryByText('Intervalos Adicionados:')).toBeNull();
      expect(getByText('R$ 0,00')).toBeTruthy();

      fireEvent.changeText(getByPlaceholderText('0,00'), '3');
      fireEvent.press(getByText('Adicionar ao Carrinho'));
      expect(adicionarItens.mock.calls[0][0]).toEqual([
        expect.objectContaining({ colocacao_inicial: 1, colocacao_final: 5, valor_palpite: 3, total_item: 3 }),
      ]);
    });

    it('Por Cada multiplica pelas colocações e Rateado não', () => {
      setParams(milhar);
      const { getByText, getByPlaceholderText, UNSAFE_getByType } = render(<PremiosScreen />);
      const { Switch } = require('react-native');

      fireEvent.press(getByText('5'));
      fireEvent.changeText(getByPlaceholderText('0,00'), '2');
      expect(getByText('R$ 10,00')).toBeTruthy();

      fireEvent(UNSAFE_getByType(Switch), 'valueChange', true);
      expect(getByText('R$ 2,00')).toBeTruthy();
    });

    it('adiciona e remove intervalos e envia um item por intervalo, todos de uma vez', () => {
      setParams(milhar);
      const { getByText, getByPlaceholderText, getAllByTestId, queryByText } = render(
        <PremiosScreen />,
      );

      fireEvent.changeText(getByPlaceholderText('0,00'), '1,50');
      fireEvent.press(getByText('Adicionar Intervalo'));
      expect(getByText('Intervalos Adicionados:')).toBeTruthy();

      fireEvent.press(getByText('3'));
      fireEvent.changeText(getByPlaceholderText('0,00'), '1');
      fireEvent.press(getByText('Adicionar Intervalo'));
      expect(getAllByTestId('icon-trash-outline')).toHaveLength(2);

      fireEvent.press(getAllByTestId('icon-trash-outline')[1]);
      expect(getAllByTestId('icon-trash-outline')).toHaveLength(1);

      fireEvent.press(getByText('3'));
      fireEvent.changeText(getByPlaceholderText('0,00'), '2');
      fireEvent.press(getByText('Adicionar Intervalo'));

      fireEvent.press(getByText('Adicionar ao Carrinho'));
      // Um lote só: o carrinho aceita todos os intervalos ou nenhum (limite de 150).
      expect(adicionarItens).toHaveBeenCalledTimes(1);
      const itens = adicionarItens.mock.calls[0][0];
      expect(itens).toHaveLength(2);
      expect(itens[0]).toEqual(
        expect.objectContaining({ colocacao_inicial: 1, colocacao_final: 1, valor_palpite: 1.5 }),
      );
      expect(queryByText('Intervalo obrigatório')).toBeNull();
    });

    it('mostra alerta quando o carrinho recusa o item', () => {
      setParams(milhar);
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      adicionarItens.mockImplementationOnce(() => {
        throw new Error('Limite máximo de 150 apostas atingido.');
      });
      const { getByText, getByPlaceholderText } = render(<PremiosScreen />);

      fireEvent.changeText(getByPlaceholderText('0,00'), '1');
      fireEvent.press(getByText('Adicionar ao Carrinho'));

      expect(alert).toHaveBeenCalledWith(
        'Não foi possível adicionar',
        'Limite máximo de 150 apostas atingido.',
      );
      expect(router.dismissAll).not.toHaveBeenCalled();
      alert.mockRestore();
    });

    it('voltar no estado sem palpites chama router.back', () => {
      setParams({ ...milhar, palpites: '[]' });
      const { getByTestId } = render(<PremiosScreen />);

      fireEvent.press(getByTestId('premios-voltar-button'));
      expect(router.back).toHaveBeenCalled();
    });
  });

  it('sem parâmetro de limite a grade é 1–10, e o 10º é aceito (CR-13)', () => {
    setParams({ ...baseParams });
    const { getByTestId, queryByTestId, getByText, getByPlaceholderText } = render(<PremiosScreen />);

    expect(getByTestId('premio-10')).toBeTruthy();
    expect(queryByTestId('premio-11')).toBeNull();
    fireEvent.press(getByTestId('premio-10'));
    fireEvent.changeText(getByPlaceholderText('0,00'), '1');
    fireEvent.press(getByText('Adicionar ao Carrinho'));

    expect(adicionarItens).toHaveBeenCalledWith([
      expect.objectContaining({ colocacao_inicial: 1, colocacao_final: 10, total_item: 10 }),
    ]);
  });

  describe('jogo instantâneo', () => {
    const paramsDezena = {
      modalidadeId: '39',
      modalidadeNome: 'Dezena Instantânea',
      modalidadeSigla: 'DINST',
      digitos: '2',
      filtroBanca: '5',
      qtdPremios: '5',
      palpites: JSON.stringify(['85', '94']),
    };

    it('prêmios só de 1 até qtd_premios', () => {
      setParams({ ...paramsDezena, qtdPremios: '3' });
      const { getByTestId, queryByTestId, getByText } = render(<PremiosScreen />);

      expect(getByText(/1º ao 3º/)).toBeTruthy();
      expect(getByTestId('premio-3')).toBeTruthy();
      expect(queryByTestId('premio-4')).toBeNull();
    });

    it('dezena do 1º ao 5º vai para o carrinho como jogo 5', () => {
      setParams(paramsDezena);
      const { getByTestId, getByText, getByPlaceholderText } = render(<PremiosScreen />);

      fireEvent.press(getByTestId('premio-5'));
      fireEvent.changeText(getByPlaceholderText('0,00'), '0,50');
      fireEvent.press(getByText('Adicionar ao Carrinho'));

      expect(adicionarItens).toHaveBeenCalledWith([
        expect.objectContaining({
          filtro_banca: 5,
          modalidade: expect.objectContaining({ id: 39, sigla: 'DINST', digitos: 2, qtd_premios: 5 }),
          palpites: ['85', '94'],
          colocacao_inicial: 1,
          colocacao_final: 5,
          valor_palpite: 0.5,
          total_item: 5,
          bitT_rateado: false,
        }),
      ]);
    });
  });
});
