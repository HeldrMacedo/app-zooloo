// @ts-nocheck
import React from 'react';
import { Alert, Platform } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import BilheteDetalheScreen from '../../app/bilhete/[id]';
import { BilheteService } from '@/services/bilheteService';

jest.mock('@/services/bilheteService', () => ({
  BilheteService: { detalhe: jest.fn(), cancelar: jest.fn(), itensParaRepetir: jest.fn() },
}));

const mockAuth = { permissoes: null };
jest.mock('@/context/AuthContext', () => ({ useAuth: () => mockAuth }));

const mockAdicionarItens = jest.fn();
let mockSessaoAtiva = true;
let mockItens = [];
jest.mock('@/context/CarrinhoContext', () => ({
  useCarrinho: () => ({ itens: mockItens, adicionarItens: mockAdicionarItens, capturarSessao: () => () => mockSessaoAtiva }),
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({ id: '10' })),
  useFocusEffect: (fn) => require('react').useEffect(fn, [fn]),
}));

const { router, useLocalSearchParams } = require('expo-router');

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

jest.mock('@/components/PuleTermica', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return {
    __esModule: true,
    default: ({ segundaVia, onFechar }) =>
      React.createElement(
        TouchableOpacity,
        { onPress: onFechar },
        React.createElement(Text, null, segundaVia ? 'PULE 2a VIA' : 'PULE ORIGINAL'),
      ),
  };
});

const detalhe = (over = {}) => ({
  jb_id: 10,
  bilhete_numero: 12,
  string_autorizacao: 'AB12CD34',
  data_hora: '2026-11-29 10:05:33',
  nome_cliente: 'Maria',
  total_bilhete: 8,
  cancelado: 'N',
  reimpressao: 0,
  vendedor_nome: 'joão',
  sorteios: [
    {
      jb_sorteio_id: 1, sorteio_id: 9, sorteio_numero: 2, data_sorteio: '2026-11-29',
      extracao_descricao: 'CM 17:00', modalidade_id: 2, modalidade_apresentacao: 'Milhar',
      palpites: ['1234', '5678'], colocao_inicial: 1, colocao_final: 5,
      valor_palpites: 0.4, total_sorteio: 8, sorteado: 'N', sorteado_valor: 0, previsao_premio: 2000,
    },
  ],
  ...over,
});

// Aciona o botão `texto` do último Alert.alert.
const confirmarAlert = async (texto) => {
  const botoes = Alert.alert.mock.calls.at(-1)[2];
  await act(async () => {
    await botoes.find((b) => b.text === texto).onPress();
  });
};

describe('BilheteDetalheScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.permissoes = null;
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  describe('permissões do vendedor', () => {
    const premiado = () => detalhe({ sorteios: [{ ...detalhe().sorteios[0], sorteado: 'S', sorteado_pago: 'N' }] });
    const todas = { pode_reimprimir: 'S', pode_cancelar: 'S', pode_pagar: 'S' };

    it.each([
      ['sem permissões salvas', null],
      ['com todas liberadas', todas],
    ])('%s mostra Reimprimir, Cancelar e Pagar', async (_nome, permissoes) => {
      mockAuth.permissoes = permissoes;
      BilheteService.detalhe.mockResolvedValueOnce(premiado());
      const { findByText, getByText } = render(<BilheteDetalheScreen />);
      expect(await findByText('Reimprimir')).toBeTruthy();
      expect(getByText('Cancelar bilhete')).toBeTruthy();
      expect(getByText('Pagar prêmio')).toBeTruthy();
    });

    it.each([
      ['pode_reimprimir', 'Reimprimir'],
      ['pode_cancelar', 'Cancelar bilhete'],
      ['pode_pagar', 'Pagar prêmio'],
    ])('%s = N esconde só "%s"', async (flag, rotulo) => {
      mockAuth.permissoes = { ...todas, [flag]: 'N' };
      BilheteService.detalhe.mockResolvedValueOnce(premiado());
      const { findByText, queryByText } = render(<BilheteDetalheScreen />);
      await findByText('Repetir aposta');
      const visiveis = ['Reimprimir', 'Cancelar bilhete', 'Pagar prêmio'].filter((r) => queryByText(r));
      expect(visiveis).toEqual(['Reimprimir', 'Cancelar bilhete', 'Pagar prêmio'].filter((r) => r !== rotulo));
    });
  });

  it('mostra só os valores devolvidos pelo backend', async () => {
    BilheteService.detalhe.mockResolvedValueOnce(detalhe());

    const { findByText, getAllByText } = render(<BilheteDetalheScreen />);

    expect(await findByText('Bilhete 000012')).toBeTruthy();
    expect(getAllByText('R$ 8,00').length).toBeGreaterThan(0);
    expect(await findByText('000002 CM 17:00 29/11/2026')).toBeTruthy();
    expect(await findByText('1234, 5678')).toBeTruthy();
    expect(BilheteService.detalhe).toHaveBeenCalledWith(10);
  });

  it('mostra o erro do backend ao não conseguir carregar', async () => {
    BilheteService.detalhe.mockRejectedValueOnce(new Error('Bilhete não pertence a este vendedor'));
    const { findByText } = render(<BilheteDetalheScreen />);
    expect(await findByText('Bilhete não pertence a este vendedor')).toBeTruthy();
  });

  it('bilhete cancelado não oferece reimprimir nem cancelar, mas pode ser repetido', async () => {
    BilheteService.detalhe.mockResolvedValueOnce(detalhe({ cancelado: 'S' }));
    const { findByText, queryByText, getByText } = render(<BilheteDetalheScreen />);

    expect(await findByText('CANCELADO')).toBeTruthy();
    expect(queryByText('Reimprimir')).toBeNull();
    expect(queryByText('Cancelar bilhete')).toBeNull();
    expect(getByText('Repetir aposta')).toBeTruthy();
  });

  describe('repetir', () => {
    it('sessão encerrada durante a busca: não leva o operador seguinte ao carrinho', async () => {
      const { router } = require('expo-router');
      router.push.mockClear();
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockImplementationOnce(async () => {
        mockSessaoAtiva = false;
        return { itens: [itemCarrinho], ignorados: 0, avisos: [] };
      });
      const { findByTestId } = render(<BilheteDetalheScreen />);
      const botao = await findByTestId('botao-repetir');
      await act(async () => {
        fireEvent.press(botao);
      });

      expect(BilheteService.itensParaRepetir).toHaveBeenCalled();
      expect(mockAdicionarItens).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
      mockSessaoAtiva = true;
    });

    const itemCarrinho = { filtro_banca: 1, modalidade: { id: 2 }, palpites: ['1234'], valor_palpite: 1, total_item: 1 };

    it('põe os itens do backend no carrinho e abre o carrinho', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockResolvedValueOnce({ itens: [itemCarrinho], ignorados: 0, avisos: [] });
      const { findByTestId } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByTestId('botao-repetir'));

      await waitFor(() => expect(router.push).toHaveBeenCalledWith('/aposta/preview'));
      expect(BilheteService.itensParaRepetir).toHaveBeenCalledWith(10);
      expect(mockAdicionarItens).toHaveBeenCalledWith([itemCarrinho], false);
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    const abrirRevisao = async (resposta = { itens: [itemCarrinho], ignorados: 1, avisos: ['O valor por palpite mudou.'] }) => {
      const { router } = require('expo-router');
      router.push.mockClear();
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockResolvedValueOnce(resposta);
      const tela = render(<BilheteDetalheScreen />);
      const botao = await tela.findByTestId('botao-repetir');
      await act(async () => {
        fireEvent.press(botao);
      });
      return { ...tela, router };
    };

    it('mostra as perdas antes de incluir; "Incluir" leva ao carrinho', async () => {
      const { router } = await abrirRevisao();

      expect(Alert.alert).toHaveBeenCalledWith(
        'Repetir bilhete',
        '1 aposta não foi repetida: a modalidade ou o número não está mais disponível.\nO valor por palpite mudou.',
        expect.any(Array),
        expect.any(Object),
      );
      expect(mockAdicionarItens).not.toHaveBeenCalled();

      await confirmarAlert('Incluir');

      expect(mockAdicionarItens).toHaveBeenCalledWith([itemCarrinho], false);
      expect(router.push).toHaveBeenCalledWith('/aposta/preview');
    });

    it('"Voltar" na revisão não altera o carrinho', async () => {
      const { router } = await abrirRevisao();

      await confirmarAlert('Voltar');

      expect(mockAdicionarItens).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });

    it('sessão encerrada com a revisão aberta: nada entra no carrinho', async () => {
      const { router } = await abrirRevisao();
      mockSessaoAtiva = false;

      await confirmarAlert('Incluir');

      expect(mockAdicionarItens).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
      mockSessaoAtiva = true;
    });

    it('limite de 150: nada entra e o motivo aparece', async () => {
      mockAdicionarItens.mockImplementationOnce(() => {
        throw new Error('Cabe só mais 1 aposta no carrinho (limite de 150).');
      });
      const tela = await abrirRevisao({ itens: [itemCarrinho, itemCarrinho], ignorados: 0, avisos: [] });

      expect(await tela.findByText('Cabe só mais 1 aposta no carrinho (limite de 150).')).toBeTruthy();
      expect(tela.router.push).not.toHaveBeenCalled();
    });

    describe('bilhete dividido entre extrações', () => {
      const parte = { ...itemCarrinho, valor_palpite: 0.33 };
      const dividido = { itens: [itemCarrinho], semDivisao: [parte], ignorados: 0, avisos: [] };
      afterEach(() => {
        mockItens = [];
      });

      it('carrinho vazio: valor digitado com a chave ligada, depois do aviso', async () => {
        await abrirRevisao(dividido);
        expect(Alert.alert.mock.calls.at(-1)[1]).toContain('"Ratear" volta ligada');
        await confirmarAlert('Incluir');
        expect(mockAdicionarItens).toHaveBeenCalledWith([itemCarrinho], true);
      });

      it('carrinho com apostas: valor de uma extração, sem ligar a chave', async () => {
        mockItens = [{ ...itemCarrinho, id_interno: 'x' }];
        await abrirRevisao(dividido);
        expect(Alert.alert.mock.calls.at(-1)[1]).toContain('valor de uma extração');
        await confirmarAlert('Incluir');
        expect(mockAdicionarItens).toHaveBeenCalledWith([parte], false);
      });
    });

    it('dois toques antes de redesenhar fazem uma só repetição', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockResolvedValue({ itens: [itemCarrinho], ignorados: 0, avisos: [] });
      const { findByTestId } = render(<BilheteDetalheScreen />);
      const botao = await findByTestId('botao-repetir');

      await act(async () => {
        fireEvent.press(botao);
        fireEvent.press(botao);
      });

      expect(BilheteService.itensParaRepetir).toHaveBeenCalledTimes(1);
      expect(mockAdicionarItens).toHaveBeenCalledTimes(1);
    });

    it('saiu da tela com a revisão aberta: nada entra no carrinho', async () => {
      const { router, unmount } = await abrirRevisao();
      unmount();

      await confirmarAlert('Incluir');

      expect(mockAdicionarItens).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });

    it('saiu da tela antes da resposta: nada entra no carrinho nem abre o Preview', async () => {
      router.push.mockClear();
      let concluir;
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockReturnValueOnce(new Promise((ok) => (concluir = ok)));
      const tela = render(<BilheteDetalheScreen />);
      const botao = await tela.findByTestId('botao-repetir');
      await act(async () => {
        fireEvent.press(botao);
      });
      tela.unmount();

      await act(async () => concluir({ itens: [itemCarrinho], ignorados: 0, avisos: [] }));

      expect(mockAdicionarItens).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });

    it('sem nada para repetir mostra o motivo e não abre o carrinho', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockResolvedValueOnce({ itens: [], ignorados: 2, avisos: [] });
      const { findByTestId, findByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByTestId('botao-repetir'));

      expect(
        await findByText('2 apostas não foram repetidas: a modalidade ou o número não está mais disponível.'),
      ).toBeTruthy();
      expect(mockAdicionarItens).not.toHaveBeenCalled();
      expect(router.push).not.toHaveBeenCalled();
    });

    it('carrinho com outro jogo mostra o erro do carrinho', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.itensParaRepetir.mockResolvedValueOnce({ itens: [itemCarrinho], ignorados: 0, avisos: [] });
      mockAdicionarItens.mockImplementationOnce(() => {
        throw new Error('O carrinho já tem apostas de outro jogo.');
      });
      const { findByTestId, findByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByTestId('botao-repetir'));

      expect(await findByText('O carrinho já tem apostas de outro jogo.')).toBeTruthy();
      expect(router.push).not.toHaveBeenCalled();
    });
  });

  it('mostra prêmio do item quando o backend marca sorteado', async () => {
    const base = detalhe().sorteios[0];
    BilheteService.detalhe.mockResolvedValueOnce(
      detalhe({ sorteios: [{ ...base, sorteado: 'S', sorteado_valor: 1500 }] }),
    );
    const { findByText } = render(<BilheteDetalheScreen />);
    expect(await findByText('PREMIADO: R$ 1.500,00')).toBeTruthy();
  });

  it('item não sorteado não mostra prêmio', async () => {
    BilheteService.detalhe.mockResolvedValueOnce(detalhe());
    const { findByText, queryByText } = render(<BilheteDetalheScreen />);
    await findByText('Bilhete 000012');
    expect(queryByText(/PREMIADO/)).toBeNull();
  });

  it('premiado não pago mostra "Pagar prêmio" e abre a tela de pagamento', async () => {
    BilheteService.detalhe.mockResolvedValue(
      detalhe({ sorteios: [{ ...detalhe().sorteios[0], sorteado: 'S', sorteado_valor: 50, sorteado_pago: 'N' }] }),
    );
    const { findByText } = render(<BilheteDetalheScreen />);
    fireEvent.press(await findByText('Pagar prêmio'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/bilhete/pagar/[id]', params: { id: '10' } });
  });

  it('prêmio já pago mostra PAGO e não oferece pagamento', async () => {
    BilheteService.detalhe.mockResolvedValue(
      detalhe({ sorteios: [{ ...detalhe().sorteios[0], sorteado: 'S', sorteado_valor: 50, sorteado_pago: 'S' }] }),
    );
    const { findByText, queryByText } = render(<BilheteDetalheScreen />);
    expect(await findByText(/PAGO:/)).toBeTruthy();
    expect(queryByText('Pagar prêmio')).toBeNull();
  });

  it('id inválido não consulta o backend nem oferece tentar de novo', async () => {
    useLocalSearchParams.mockReturnValue({ id: 'abc' });
    try {
      const { findByText, queryByText } = render(<BilheteDetalheScreen />);
      expect(await findByText('Bilhete inválido.')).toBeTruthy();
      expect(queryByText('Tentar Novamente')).toBeNull();
      expect(BilheteService.detalhe).not.toHaveBeenCalled();
    } finally {
      useLocalSearchParams.mockReturnValue({ id: '10' });
    }
  });

  it('erro de rede oferece tentar de novo', async () => {
    BilheteService.detalhe
      .mockRejectedValueOnce(new Error('Falha de rede'))
      .mockResolvedValueOnce(detalhe());
    const { findByText, getByText } = render(<BilheteDetalheScreen />);
    await findByText('Falha de rede');
    fireEvent.press(getByText('Tentar Novamente'));
    expect(await findByText('Bilhete 000012')).toBeTruthy();
  });

  describe('reimpressão', () => {
    it('pede confirmação e só então registra a reimpressão no backend', async () => {
      BilheteService.detalhe
        .mockResolvedValueOnce(detalhe())
        .mockResolvedValueOnce(detalhe({ reimpressao: 1 }));
      const { findByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByText('Reimprimir'));

      expect(Alert.alert).toHaveBeenCalled();
      expect(BilheteService.detalhe).toHaveBeenCalledTimes(1);

      await confirmarAlert('Reimprimir');

      expect(BilheteService.detalhe).toHaveBeenLastCalledWith(10, { reimprimir: true });
      expect(await findByText('PULE 2a VIA')).toBeTruthy();
    });

    it('recusa do backend (limite/permissão) aparece e não abre o pule', async () => {
      BilheteService.detalhe
        .mockResolvedValueOnce(detalhe())
        .mockRejectedValueOnce(new Error('Limite de reimpressões atingido para este bilhete'));
      const { findByText, queryByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByText('Reimprimir'));
      await confirmarAlert('Reimprimir');

      expect(await findByText('Limite de reimpressões atingido para este bilhete')).toBeTruthy();
      expect(queryByText('PULE 2a VIA')).toBeNull();
    });

    it('atualiza o contador de reimpressões com a resposta do backend', async () => {
      BilheteService.detalhe
        .mockResolvedValueOnce(detalhe())
        .mockResolvedValueOnce(detalhe({ reimpressao: 1 }));
      const { findByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByText('Reimprimir'));
      await confirmarAlert('Reimprimir');
      fireEvent.press(await findByText('PULE 2a VIA'));

      expect(await findByText('Reimpressões: 1')).toBeTruthy();
    });

    it('toque duplo abre uma confirmação só e o botão fica desativado até a resposta', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      const { findByText, getByText } = render(<BilheteDetalheScreen />);

      const botao = await findByText('Reimprimir');
      fireEvent.press(botao);
      fireEvent.press(botao);

      expect(Alert.alert).toHaveBeenCalledTimes(1);

      // Desistir libera o botão de novo.
      await confirmarAlert('Voltar');
      fireEvent.press(getByText('Reimprimir'));
      expect(Alert.alert).toHaveBeenCalledTimes(2);
    });

    it('fechar o alerta sem escolher libera o botão', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      const { findByText, getByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByText('Reimprimir'));
      await act(async () => {
        Alert.alert.mock.calls.at(-1)[3].onDismiss();
      });
      fireEvent.press(getByText('Reimprimir'));
      expect(Alert.alert).toHaveBeenCalledTimes(2);
    });

    describe('no web', () => {
      const plataforma = Platform.OS;
      let confirmOriginal;
      beforeEach(() => {
        Platform.OS = 'web';
        confirmOriginal = globalThis.confirm;
      });
      afterEach(() => {
        Platform.OS = plataforma;
        globalThis.confirm = confirmOriginal;
      });

      it('usa o confirm do navegador e reimprime ao aceitar', async () => {
        globalThis.confirm = jest.fn(() => true);
        BilheteService.detalhe
          .mockResolvedValueOnce(detalhe())
          .mockResolvedValueOnce(detalhe({ reimpressao: 1 }));
        const { findByText } = render(<BilheteDetalheScreen />);

        fireEvent.press(await findByText('Reimprimir'));

        expect(globalThis.confirm).toHaveBeenCalled();
        expect(Alert.alert).not.toHaveBeenCalled();
        expect(await findByText('PULE 2a VIA')).toBeTruthy();
        expect(BilheteService.detalhe).toHaveBeenLastCalledWith(10, { reimprimir: true });
      });

      it('recusar no confirm não chama o backend', async () => {
        globalThis.confirm = jest.fn(() => false);
        BilheteService.detalhe.mockResolvedValueOnce(detalhe());
        const { findByText } = render(<BilheteDetalheScreen />);

        fireEvent.press(await findByText('Reimprimir'));

        expect(BilheteService.detalhe).toHaveBeenCalledTimes(1);
      });
    });

    it('fechar o pule volta ao detalhe', async () => {
      BilheteService.detalhe
        .mockResolvedValueOnce(detalhe())
        .mockResolvedValueOnce(detalhe({ reimpressao: 1 }));
      const { findByText, queryByText } = render(<BilheteDetalheScreen />);

      fireEvent.press(await findByText('Reimprimir'));
      await confirmarAlert('Reimprimir');
      fireEvent.press(await findByText('PULE 2a VIA'));

      expect(queryByText('PULE 2a VIA')).toBeNull();
      expect(await findByText('Bilhete 000012')).toBeTruthy();
    });
  });

  describe('cancelamento', () => {
    const abrirCancelamento = async (utils) => {
      fireEvent.press(await utils.findByText('Cancelar bilhete'));
    };

    it('motivo limitado ao tamanho da coluna (200) com contador', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      const utils = render(<BilheteDetalheScreen />);
      await abrirCancelamento(utils);

      const input = utils.getByPlaceholderText('Motivo do cancelamento');
      expect(input.props.maxLength).toBe(200);
      fireEvent.changeText(input, 'Cliente desistiu');
      expect(utils.getByText('16/200')).toBeTruthy();
    });

    it('exige motivo preenchido para confirmar', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      const utils = render(<BilheteDetalheScreen />);
      await abrirCancelamento(utils);

      fireEvent.press(utils.getByText('Confirmar cancelamento'));
      expect(BilheteService.cancelar).not.toHaveBeenCalled();

      fireEvent.changeText(utils.getByPlaceholderText('Motivo do cancelamento'), '   ');
      fireEvent.press(utils.getByText('Confirmar cancelamento'));
      expect(BilheteService.cancelar).not.toHaveBeenCalled();
    });

    it('cancela com o motivo e relê o bilhete do backend', async () => {
      BilheteService.detalhe
        .mockResolvedValueOnce(detalhe())
        .mockResolvedValueOnce(detalhe({ cancelado: 'S' }));
      BilheteService.cancelar.mockResolvedValueOnce({
        jb_id: 10, cancelado: true, data_cancelamento: '2026-11-29 10:10:00',
      });
      const utils = render(<BilheteDetalheScreen />);
      await abrirCancelamento(utils);

      fireEvent.changeText(utils.getByPlaceholderText('Motivo do cancelamento'), ' Cliente desistiu ');
      fireEvent.press(utils.getByText('Confirmar cancelamento'));

      expect(await utils.findByText('CANCELADO')).toBeTruthy();
      expect(BilheteService.cancelar).toHaveBeenCalledWith(10, 'Cliente desistiu');
      expect(BilheteService.detalhe).toHaveBeenCalledTimes(2);
    });

    it('erro do backend aparece e o bilhete continua ativo', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      BilheteService.cancelar.mockRejectedValueOnce(new Error('Tempo limite para cancelamento esgotado'));
      const utils = render(<BilheteDetalheScreen />);
      await abrirCancelamento(utils);

      fireEvent.changeText(utils.getByPlaceholderText('Motivo do cancelamento'), 'Erro de digitação');
      fireEvent.press(utils.getByText('Confirmar cancelamento'));

      expect(await utils.findByText('Tempo limite para cancelamento esgotado')).toBeTruthy();
      expect(utils.queryByText('CANCELADO')).toBeNull();
      expect(BilheteService.detalhe).toHaveBeenCalledTimes(1);
    });

    it('desistir fecha o modal sem chamar o backend', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(detalhe());
      const utils = render(<BilheteDetalheScreen />);
      await abrirCancelamento(utils);

      fireEvent.press(utils.getByText('Voltar'));

      expect(utils.queryByPlaceholderText('Motivo do cancelamento')).toBeNull();
      expect(BilheteService.cancelar).not.toHaveBeenCalled();
    });
  });

  describe('bilhete instantâneo', () => {
    const instantaneo = () =>
      detalhe({
        total_bilhete: 1,
        premio_total: 0,
        sorteios: [
          {
            jb_sorteio_id: 3, sorteio_id: 31, sorteio_numero: 31, data_sorteio: '2026-12-05',
            extracao_descricao: 'Instantânea', modalidade_id: 22, modalidade_apresentacao: 'Milhar Instantânea',
            modalidade_sigla: 'MINST', palpites: ['2545', '6545'], colocao_inicial: 1, colocao_final: 1,
            valor_palpites: 0.5, total_sorteio: 1, sorteado: 'N', sorteado_valor: 0, instantanea: true,
            numeros_sorteados: [
              { posicao: 1, numero: '8219', grupo: 5, grupo_descricao: 'CACHORRO' },
              { posicao: 2, numero: '4500', grupo: 25, grupo_descricao: 'VACA' },
            ],
          },
        ],
      });

    it('não oferece cancelar, mas reimprime', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(instantaneo());
      const { findByText, queryByText, getByText } = render(<BilheteDetalheScreen />);
      await findByText('Bilhete 000012');
      expect(queryByText('Cancelar bilhete')).toBeNull();
      expect(getByText('Reimprimir')).toBeTruthy();
    });

    it('falha de resultado: avisa e consultar relê sem contar reimpressão', async () => {
      const falha = instantaneo();
      falha.sorteios[0].numeros_sorteados = [];
      BilheteService.detalhe.mockResolvedValueOnce(falha).mockResolvedValueOnce(instantaneo());
      const { findByText, getByTestId, queryByText } = render(<BilheteDetalheScreen />);
      expect(await findByText('Falha ao receber o resultado. Consulte o bilhete.')).toBeTruthy();
      fireEvent.press(getByTestId('consultar-resultado'));
      expect(await findByText('Resultado JI:')).toBeTruthy();
      expect(queryByText(/Falha ao receber/)).toBeNull();
      expect(BilheteService.detalhe).toHaveBeenLastCalledWith(10);
    });

    it('falha de resultado: não anuncia prêmio nem oferece pagar; volta ao consultar', async () => {
      const premiado = () => {
        const b = instantaneo();
        Object.assign(b.sorteios[0], { sorteado: 'S', sorteado_valor: 4000, sorteado_pago: 'N' });
        return b;
      };
      const falha = premiado();
      falha.sorteios[0].numeros_sorteados = [];
      BilheteService.detalhe.mockResolvedValueOnce(falha).mockResolvedValueOnce(premiado());
      const { findByText, getByTestId, queryByText, queryByTestId } = render(<BilheteDetalheScreen />);
      await findByText('Falha ao receber o resultado. Consulte o bilhete.');
      expect(queryByText(/PREMIADO/)).toBeNull();
      expect(queryByTestId('botao-pagar-premio')).toBeNull();
      fireEvent.press(getByTestId('consultar-resultado'));
      expect(await findByText(/PREMIADO/)).toBeTruthy();
      expect(getByTestId('botao-pagar-premio')).toBeTruthy();
    });

    it('mostra os números sorteados de cada item', async () => {
      BilheteService.detalhe.mockResolvedValueOnce(instantaneo());
      const { findByText, getByText } = render(<BilheteDetalheScreen />);
      expect(await findByText('Resultado JI:')).toBeTruthy();
      expect(getByText('1 - 8219 05')).toBeTruthy();
      expect(getByText('2 - 4500 25')).toBeTruthy();
    });
  });
});
