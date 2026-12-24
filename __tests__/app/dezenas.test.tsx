// @ts-nocheck
import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import DezenasScreen from '../../app/aposta/dezenas';
import { ApostaService } from '@/services/apostaService';

jest.mock('@/services/apostaService', () => ({
  ApostaService: { listarModalidades: jest.fn() },
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ filtroBanca: '2' })),
  useNavigation: jest.fn(),
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: (props: { name: string; testID?: string }) =>
      React.createElement(Text, { testID: props.testID || `icon-${props.name}` }, props.name),
  };
});

const carrinho = {
  adicionarItem: jest.fn(),
  adicionarItens: jest.fn(),
  itensQuantidade: 0,
  getTotalEstimado: () => 0,
};
jest.mock('@/context/CarrinhoContext', () => ({
  useCarrinho: () => mockCarrinho(),
  LIMITE_ITENS_CARRINHO: 150,
}));
function mockCarrinho() {
  return carrinho;
}

const QUININHA_13 = {
  id: 5, nome: 'Quininha 13', sigla: 'QUI', digitos: 2, ativa: true, filtro_banca: 2,
  qtd_dezenas: 13, qtd_dezenas_grade: 80, multiplicador_colocacao_01: 4000,
};
const QUININHA_14 = { ...QUININHA_13, id: 6, nome: 'Quininha 14', qtd_dezenas: 14, multiplicador_colocacao_01: 3000 };
const QUININHA_PEQUENA = { ...QUININHA_13, id: 7, nome: 'Quininha 3', qtd_dezenas: 3, qtd_dezenas_grade: 10 };
const INATIVA = { ...QUININHA_13, id: 8, nome: 'Quininha 20', qtd_dezenas: 20, ativa: false };

let setOptions: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  carrinho.adicionarItem.mockReset();
  carrinho.adicionarItens.mockReset();
  setOptions = jest.fn();
  (useNavigation as jest.Mock).mockReturnValue({ setOptions });
  (useLocalSearchParams as jest.Mock).mockReturnValue({ filtroBanca: '2' });
  (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([QUININHA_14, INATIVA, QUININHA_13, QUININHA_PEQUENA]);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

async function abrir() {
  const utils = render(<DezenasScreen />);
  // Primeira renderização do arquivo é lenta (cache frio do Jest).
  await waitFor(() => expect(utils.getByTestId('grade-dezenas')).toBeTruthy(), { timeout: 10000 });
  return utils;
}

function marcar(getByTestId, dezenas: number[]) {
  dezenas.forEach((n) => fireEvent.press(getByTestId(`dezena-${String(n).padStart(2, '0')}`)));
}

const TREZE = [1, 5, 9, 13, 22, 31, 40, 44, 51, 60, 66, 71, 80];

describe('DezenasScreen', () => {
  it('carrega as modalidades ativas do jogo em ordem de dezenas e seleciona a primeira', async () => {
    const { getByTestId, queryByTestId, getByText } = await abrir();

    expect(ApostaService.listarModalidades).toHaveBeenCalledWith(2);
    expect(queryByTestId('modalidade-8')).toBeNull();
    expect(getByTestId('modalidade-7').props.accessibilityState).toEqual({ selected: true });
    expect(getByTestId('modalidade-5').props.accessibilityState).toEqual({ selected: false });
    // Quininha 3 tem cartela de 10.
    expect(queryByTestId('dezena-11')).toBeNull();
    expect(getByText('Marque 3 dezenas')).toBeTruthy();
    expect(setOptions).toHaveBeenCalledWith(expect.objectContaining({ title: 'Quininha' }));
  });

  it('marca até a quantidade da modalidade e adiciona a cartela ao carrinho', async () => {
    const { getByTestId, getByText, getByPlaceholderText, queryByText } = await abrir();
    fireEvent.press(getByTestId('modalidade-5'));

    marcar(getByTestId, TREZE);
    expect(getByText('Cartela completa')).toBeTruthy();
    // A 14ª dezena não entra: a Quininha 13 aceita só 13.
    expect(getByTestId('dezena-02').props.accessibilityState.disabled).toBe(true);

    fireEvent.changeText(getByPlaceholderText('0,00'), '2,00');
    // O app não calcula prêmio (A14): só mostra o multiplicador que veio do backend.
    expect(queryByText(/retorno/i)).toBeNull();
    expect(queryByText('R$ 8.000,00')).toBeNull();
    expect(within(getByTestId('modalidade-5')).getByText('paga 4.000x')).toBeTruthy();
    fireEvent.press(getByTestId('botao-adicionar'));

    expect(carrinho.adicionarItem).toHaveBeenCalledWith({
      filtro_banca: 2,
      modalidade: expect.objectContaining({ id: 5, sigla: 'QUI', qtd_dezenas: 13 }),
      palpites: ['01', '05', '09', '13', '22', '31', '40', '44', '51', '60', '66', '71', '80'],
      colocacao_inicial: 1,
      colocacao_final: 1,
      valor_palpite: 2,
      total_item: 2,
      bitT_rateado: true,
    });
    // Cartela limpa para a próxima; valor e modalidade ficam.
    expect(getByText('Marque 13 dezenas')).toBeTruthy();
    expect(getByTestId('aviso-cartela').props.children).toBe('Cartela adicionada ao carrinho.');
  });

  it('adicionar fica desativado até completar a cartela', async () => {
    const { getByTestId, getByText } = await abrir();
    marcar(getByTestId, [1]);
    expect(getByText('Faltam 2 dezenas')).toBeTruthy();
    fireEvent.press(getByTestId('botao-adicionar'));
    expect(carrinho.adicionarItem).not.toHaveBeenCalled();
    marcar(getByTestId, [2]);
    expect(getByText('Falta 1 dezena')).toBeTruthy();
  });

  it('cartela completa sem valor pede o valor e não deixa adicionar', async () => {
    const { getByTestId, getByText, getByPlaceholderText } = await abrir();
    marcar(getByTestId, [1, 2, 3]);
    expect(getByText('Digite o valor da cartela')).toBeTruthy();
    expect(getByTestId('botao-adicionar')).toBeDisabled();
    fireEvent.press(getByTestId('botao-adicionar'));
    expect(carrinho.adicionarItem).not.toHaveBeenCalled();

    fireEvent.changeText(getByPlaceholderText('0,00'), '1');
    expect(getByText('Adicionar ao carrinho')).toBeTruthy();
    expect(getByTestId('botao-adicionar')).not.toBeDisabled();
  });

  it('valor da cartela aceita no máximo 2 casas decimais', async () => {
    const { getByPlaceholderText } = await abrir();
    fireEvent.changeText(getByPlaceholderText('0,00'), '1.555');
    expect(getByPlaceholderText('0,00').props.value).toBe('1,55');
  });

  it('Lotinha desenha a cartela de 25', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ filtroBanca: '4' });
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([
      { ...QUININHA_13, id: 25, nome: 'Lotinha 17', sigla: 'LOT', filtro_banca: 4, qtd_dezenas: 17, qtd_dezenas_grade: 25 },
    ]);
    const { getByTestId, queryByTestId, getByText } = await abrir();
    expect(ApostaService.listarModalidades).toHaveBeenCalledWith(4);
    expect(getByTestId('dezena-25')).toBeTruthy();
    expect(queryByTestId('dezena-26')).toBeNull();
    expect(getByText('Marque 17 dezenas')).toBeTruthy();
    expect(setOptions).toHaveBeenCalledWith(expect.objectContaining({ title: 'Lotinha' }));
  });

  it('erro do carrinho (outro jogo, limite) aparece em alerta', async () => {
    carrinho.adicionarItem.mockImplementation(() => {
      throw new Error('O carrinho já tem apostas de outro jogo.');
    });
    const { getByTestId, getByPlaceholderText } = await abrir();
    marcar(getByTestId, [1, 2, 3]);
    fireEvent.changeText(getByPlaceholderText('0,00'), '1');
    fireEvent.press(getByTestId('botao-adicionar'));
    expect(Alert.alert).toHaveBeenCalledWith('Não foi possível adicionar', 'O carrinho já tem apostas de outro jogo.');
  });

  it('trocar de modalidade mantém as dezenas que cabem na nova cartela', async () => {
    const { getByTestId, getByText } = await abrir();
    fireEvent.press(getByTestId('modalidade-5'));
    marcar(getByTestId, [2, 9, 70]);
    fireEvent.press(getByTestId('modalidade-7'));
    // Cartela de 10 e 3 dezenas: 70 sai.
    expect(getByText('Falta 1 dezena')).toBeTruthy();
    expect(getByTestId('dezena-02').props.accessibilityState.checked).toBe(true);
    expect(getByTestId('dezena-09').props.accessibilityState.checked).toBe(true);
  });

  it('surpresa completa a cartela e limpar esvazia', async () => {
    const { getByTestId, getByText } = await abrir();
    fireEvent.press(getByTestId('modalidade-5'));
    fireEvent.press(getByTestId('botao-surpresa'));
    expect(getByText('Cartela completa')).toBeTruthy();
    fireEvent.press(getByTestId('botao-limpar'));
    expect(getByText('Marque 13 dezenas')).toBeTruthy();
  });

  it('lote gera as cartelas aleatórias e põe todas no carrinho', async () => {
    const { getByTestId, getByText } = await abrir();
    fireEvent.press(getByTestId('botao-lote'));

    const modal = within(getByTestId('lote-modal'));
    fireEvent.press(modal.getByTestId('lote-modalidade-5'));
    fireEvent.changeText(modal.getByPlaceholderText('0,00'), '1,50');
    fireEvent.press(modal.getByTestId('lote-mais'));
    fireEvent.press(modal.getByTestId('lote-mais'));
    expect(modal.getByTestId('lote-quantidade').props.children).toBe(3);
    fireEvent.press(modal.getByTestId('lote-confirmar'));

    expect(carrinho.adicionarItens).toHaveBeenCalledTimes(1);
    const itens = carrinho.adicionarItens.mock.calls[0][0];
    expect(itens).toHaveLength(3);
    itens.forEach((item) => {
      expect(item.palpites).toHaveLength(13);
      expect(item.modalidade.id).toBe(5);
      expect(item.valor_palpite).toBe(1.5);
      expect(item.filtro_banca).toBe(2);
    });
    expect(getByText('3 cartelas adicionadas ao carrinho.')).toBeTruthy();
  });

  it('lote: valor aceita no máximo 2 casas decimais', async () => {
    const { getByTestId } = await abrir();
    fireEvent.press(getByTestId('botao-lote'));
    const modal = within(getByTestId('lote-modal'));
    fireEvent.changeText(modal.getByPlaceholderText('0,00'), '2,999');
    expect(modal.getByPlaceholderText('0,00').props.value).toBe('2,99');
  });

  it('lote: quantidade fica entre 1 e 99 e valor vazio é recusado', async () => {
    const { getByTestId } = await abrir();
    fireEvent.press(getByTestId('botao-lote'));
    const modal = within(getByTestId('lote-modal'));

    fireEvent.press(modal.getByTestId('lote-menos'));
    expect(modal.getByTestId('lote-quantidade').props.children).toBe(1);
    for (let i = 0; i < 120; i++) fireEvent.press(modal.getByTestId('lote-mais'));
    expect(modal.getByTestId('lote-quantidade').props.children).toBe(99);

    fireEvent.press(modal.getByTestId('lote-confirmar'));
    expect(Alert.alert).toHaveBeenCalledWith('Valor inválido', 'Digite o valor de cada cartela.');
    expect(carrinho.adicionarItens).not.toHaveBeenCalled();
  });

  it('lote que passa do limite do carrinho avisa e não fecha', async () => {
    carrinho.adicionarItens.mockImplementation(() => {
      throw new Error('Limite máximo de 150 apostas atingido.');
    });
    const { getByTestId } = await abrir();
    fireEvent.press(getByTestId('botao-lote'));
    const modal = within(getByTestId('lote-modal'));
    fireEvent.changeText(modal.getByPlaceholderText('0,00'), '1');
    fireEvent.press(modal.getByTestId('lote-confirmar'));
    expect(Alert.alert).toHaveBeenCalledWith('Não foi possível adicionar', 'Limite máximo de 150 apostas atingido.');
    expect(getByTestId('lote-modal')).toBeTruthy();
  });

  it('lote com cartela pequena avisa quantas cartelas diferentes cabem', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([
      // Sem prêmio cadastrado.
      { ...QUININHA_13, id: 9, nome: 'Mini', qtd_dezenas: 2, qtd_dezenas_grade: 2, multiplicador_colocacao_01: undefined },
    ]);
    const { getByTestId, getByText, queryByText } = await abrir();
    expect(queryByText(/paga/)).toBeNull();
    expect(getByTestId('modalidade-9').props.accessibilityLabel).toBe('2 dezenas');
    fireEvent.press(getByTestId('botao-lote'));
    const modal = within(getByTestId('lote-modal'));
    fireEvent.changeText(modal.getByPlaceholderText('0,00'), '1');
    fireEvent.press(modal.getByTestId('lote-mais'));
    fireEvent.press(modal.getByTestId('lote-confirmar'));
    expect(carrinho.adicionarItens.mock.calls[0][0]).toHaveLength(1);
    expect(getByText('1 cartela adicionada ao carrinho (só existe 1 cartela diferente nessa modalidade).')).toBeTruthy();
  });

  it('lote avisa quantas cartelas diferentes existem quando são menos que as pedidas', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([
      { ...QUININHA_13, id: 9, nome: 'Mini', qtd_dezenas: 2, qtd_dezenas_grade: 3 },
    ]);
    const { getByTestId, getByText } = await abrir();
    fireEvent.press(getByTestId('botao-lote'));
    const modal = within(getByTestId('lote-modal'));
    fireEvent.changeText(modal.getByPlaceholderText('0,00'), '1');
    for (let i = 0; i < 4; i++) fireEvent.press(modal.getByTestId('lote-mais'));
    fireEvent.press(modal.getByTestId('lote-confirmar'));
    expect(carrinho.adicionarItens.mock.calls[0][0]).toHaveLength(3);
    expect(getByText('3 cartelas adicionadas ao carrinho (só existem 3 cartelas diferentes nessa modalidade).')).toBeTruthy();
  });

  it('cancelar o lote fecha o modal', async () => {
    const { getByTestId, queryByTestId } = await abrir();
    fireEvent.press(getByTestId('botao-lote'));
    fireEvent.press(within(getByTestId('lote-modal')).getByTestId('lote-cancelar'));
    expect(queryByTestId('lote-modal')).toBeNull();
  });

  it('erro ao carregar mostra tentar novamente', async () => {
    (ApostaService.listarModalidades as jest.Mock)
      .mockRejectedValueOnce(new Error('Sem conexão'))
      .mockResolvedValueOnce([QUININHA_13]);
    const { findByText, getByTestId, findByTestId } = render(<DezenasScreen />);
    expect(await findByText('Sem conexão')).toBeTruthy();
    fireEvent.press(getByTestId('retry-button'));
    expect(await findByTestId('grade-dezenas')).toBeTruthy();
  });

  it('sem modalidade ativa mostra aviso', async () => {
    (ApostaService.listarModalidades as jest.Mock).mockResolvedValue([INATIVA]);
    const { findByText } = render(<DezenasScreen />);
    expect(await findByText('Nenhuma modalidade ativa para este jogo.')).toBeTruthy();
  });

  it('jogo inválido na rota não chama o backend', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ filtroBanca: '1' });
    const { findByText } = render(<DezenasScreen />);
    expect(await findByText('Jogo inválido.')).toBeTruthy();
    expect(ApostaService.listarModalidades).not.toHaveBeenCalled();
    expect(setOptions).toHaveBeenCalledWith(expect.objectContaining({ title: 'Cartela' }));
  });

  it('carrinho vazio no header não mostra total nem contador', async () => {
    await abrir();
    const opcoes = setOptions.mock.calls[setOptions.mock.calls.length - 1][0];
    const { queryByText, getByTestId } = render(opcoes.headerRight());
    expect(getByTestId('cart-button')).toBeTruthy();
    expect(queryByText('R$ 0,00')).toBeNull();
  });

  it('carrinho no header abre o carrinho', async () => {
    carrinho.itensQuantidade = 2;
    carrinho.getTotalEstimado = () => 4;
    await abrir();
    const opcoes = setOptions.mock.calls[setOptions.mock.calls.length - 1][0];
    const { getByTestId, getByText } = render(opcoes.headerRight());
    expect(getByText('2')).toBeTruthy();
    expect(getByText('R$ 4,00')).toBeTruthy();
    fireEvent.press(getByTestId('cart-button'));
    expect(router.push).toHaveBeenCalledWith('/aposta/preview');
    carrinho.itensQuantidade = 0;
    carrinho.getTotalEstimado = () => 0;
  });
});
