// @ts-nocheck
import React from 'react';
import { Alert, AppState } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import HomeScreen from '@/app/(tabs)/index';
import { ApostaService } from '@/services/apostaService';
import { carregarVendaPendente } from '@/services/vendaPendente';

let mockUser = null;
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ logout: jest.fn(), isLoading: false, user: mockUser }),
}));

const mockFoco = { cb: null, todos: new Set() };
const mockMudanca = { fn: null };
jest.mock('expo-router', () => {
  const React = require('react');
  return {
    router: { push: jest.fn() },
    useFocusEffect: (cb) => {
      mockFoco.cb = cb;
      mockFoco.todos.add(cb);
      React.useEffect(cb, [cb]);
    },
  };
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

jest.mock('@/components/IndicadorConexao', () => ({ IndicadorConexao: () => null }));
jest.mock('@/components/AvisosBanca', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { AvisosBanca: () => React.createElement(Text, null, 'avisos-da-banca') };
});

jest.mock('@/services/apostaService', () => ({
  ApostaService: { listarJogos: jest.fn() },
}));

jest.mock('@/services/vendaPendente', () => ({
  carregarVendaPendente: jest.fn(() => Promise.resolve(null)),
  aoMudarPendencia: (fn) => {
    mockMudanca.fn = fn;
    return () => {
      mockMudanca.fn = null;
    };
  },
}));

const mockVersao = { situacao: 'ok' };
jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: () => mockVersao }));

const carrinho = { jogo: null, itensQuantidade: 0, limparCarrinho: jest.fn() };
jest.mock('@/context/CarrinhoContext', () => ({
  ...jest.requireActual('@/context/CarrinhoContext'),
  useCarrinho: () => mockCarrinho(),
}));
function mockCarrinho() {
  return carrinho;
}

const JOGOS = [
  { filtro_banca: 1, sigla: 'JB', nome: 'JB Zooloo' },
  { filtro_banca: 2, sigla: 'QUI', nome: 'Quininha' },
  { filtro_banca: 3, sigla: 'SEN', nome: 'Seninha' },
  { filtro_banca: 4, sigla: 'LOT', nome: 'Lotinha' },
];

const INSTANTANEO = { filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea' };

/** Aperta o botão do Alert com o texto informado. */
function tocarNoAlerta(texto: string) {
  const botoes = (Alert.alert as jest.Mock).mock.calls[0][2];
  botoes.find((b) => b.text === texto).onPress?.();
}

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    carrinho.jogo = null;
    carrinho.itensQuantidade = 0;
    mockVersao.situacao = 'ok';
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue(JOGOS);
    (carregarVendaPendente as jest.Mock).mockResolvedValue(null);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('com atualização obrigatória, tocar num jogo abre a tela de atualização', async () => {
    mockVersao.situacao = 'obrigatoria';
    const { findByTestId } = render(<HomeScreen />);
    fireEvent.press(await findByTestId('jogo-JB'));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/atualizar'));
    expect(router.push).not.toHaveBeenCalledWith('/aposta/modalidades');
  });

  it('avisos da banca só com operador logado', async () => {
    const semOperador = render(<HomeScreen />);
    await semOperador.findByText('Quininha');
    expect(semOperador.queryByText('avisos-da-banca')).toBeNull();
    semOperador.unmount();
    mockUser = { id: '7', name: 'Maria' };
    try {
      const { findByText } = render(<HomeScreen />);
      expect(await findByText('avisos-da-banca')).toBeTruthy();
    } finally {
      mockUser = null;
    }
  });

  it('mostra os jogos ligados no backend', async () => {
    const { findByText, getByText } = render(<HomeScreen />);
    expect(await findByText('Quininha')).toBeTruthy();
    expect(getByText('JB Zooloo')).toBeTruthy();
    expect(getByText('Seninha')).toBeTruthy();
    expect(getByText('Lotinha')).toBeTruthy();
  });

  it('esconde o jogo que o backend não devolve', async () => {
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue([JOGOS[0], JOGOS[2]]);
    const { findByText, queryByText } = render(<HomeScreen />);
    expect(await findByText('Seninha')).toBeTruthy();
    expect(queryByText('Quininha')).toBeNull();
  });

  it('sem resposta do backend mostra só o Jogo do Bicho', async () => {
    (ApostaService.listarJogos as jest.Mock).mockRejectedValue(new Error('offline'));
    const { getByText, queryByText } = render(<HomeScreen />);
    await waitFor(() => expect(ApostaService.listarJogos).toHaveBeenCalled());
    expect(getByText('JB Zooloo')).toBeTruthy();
    expect(queryByText('Quininha')).toBeNull();
  });

  it('ao voltar o foco relê os jogos: a banca pode ter ligado um jogo ou trocado o modo do resultado', async () => {
    mockFoco.todos.clear();
    const { findByText, queryByText } = render(<HomeScreen />);
    expect(await findByText('Quininha')).toBeTruthy();
    expect(queryByText('Mod. Instantânea')).toBeNull();
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue([...JOGOS, INSTANTANEO]);
    await act(async () => mockFoco.todos.forEach((cb) => void cb()));
    expect(ApostaService.listarJogos).toHaveBeenCalledTimes(2);
    expect(await findByText('Mod. Instantânea')).toBeTruthy();
  });

  it('abre o fluxo de aposta do Jogo do Bicho', async () => {
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('JB Zooloo'));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/aposta/modalidades'));
  });

  it('abre a cartela do jogo de dezenas', async () => {
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('Seninha'));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({ pathname: '/aposta/dezenas', params: { filtroBanca: '3' } }),
    );
  });

  it('Mod. Instantânea aparece só quando o backend devolve o filtro 5', async () => {
    const view = render(<HomeScreen />);
    expect(await view.findByText('Quininha')).toBeTruthy();
    expect(view.queryByText('Mod. Instantânea')).toBeNull();
    view.unmount();

    (ApostaService.listarJogos as jest.Mock).mockResolvedValue([...JOGOS, INSTANTANEO]);
    const { findByText, getByText } = render(<HomeScreen />);
    expect(await findByText('Mod. Instantânea')).toBeTruthy();
    expect(getByText('Sorteio na hora')).toBeTruthy();
  });

  it('abre as modalidades instantâneas', async () => {
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue([...JOGOS, INSTANTANEO]);
    const { findByTestId } = render(<HomeScreen />);
    fireEvent.press(await findByTestId('jogo-INST'));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({ pathname: '/aposta/modalidades', params: { filtroBanca: '5' } }),
    );
  });

  it('mesmo jogo do carrinho entra direto', async () => {
    carrinho.jogo = 2;
    carrinho.itensQuantidade = 3;
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('Quininha'));
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('trocar de jogo com carrinho cheio pede confirmação e esvazia', async () => {
    carrinho.jogo = 2;
    carrinho.itensQuantidade = 3;
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('JB Zooloo'));

    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [titulo, mensagem] = (Alert.alert as jest.Mock).mock.calls[0];
    expect(titulo).toBe('Trocar de jogo?');
    expect(mensagem).toBe('O carrinho tem 3 apostas de Quininha. Trocar de jogo esvazia o carrinho.');
    expect(router.push).not.toHaveBeenCalled();

    tocarNoAlerta('Esvaziar e trocar');
    expect(carrinho.limparCarrinho).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith('/aposta/modalidades');
  });

  it('cancelar a troca mantém o carrinho', async () => {
    carrinho.jogo = 1;
    carrinho.itensQuantidade = 1;
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('Lotinha'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toBe(
      'O carrinho tem 1 aposta de JB Zooloo. Trocar de jogo esvazia o carrinho.',
    );
    tocarNoAlerta('Cancelar');
    expect(carrinho.limparCarrinho).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('com venda não confirmada não deixa trocar de jogo', async () => {
    carrinho.jogo = 2;
    carrinho.itensQuantidade = 2;
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ chave: 'v-1' });
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('Seninha'));
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith(
        'Venda não confirmada',
        'Resolva a venda não confirmada no carrinho antes de trocar de jogo.',
      ),
    );
    expect(carrinho.limparCarrinho).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('HomeScreen — venda não confirmada com o carrinho vazio', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    carrinho.jogo = null;
    carrinho.itensQuantidade = 0;
    mockVersao.situacao = 'ok';
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue(JOGOS);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('não abre outro jogo antes de resolver a venda (ex.: depois de reiniciar o app)', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ chave: 'v-1', itens: [{ filtro_banca: 2 }] });
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('JB Zooloo'));
    await waitFor(() =>
      expect(Alert.alert).toHaveBeenCalledWith(
        'Venda não confirmada',
        'A última venda, de Quininha, ficou sem confirmação. Abra Quininha e resolva no carrinho antes de vender outro jogo.',
      ),
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it('abre o mesmo jogo da venda não confirmada', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ chave: 'v-1', itens: [{ filtro_banca: 2 }] });
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('Quininha'));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({ pathname: '/aposta/dezenas', params: { filtroBanca: '2' } }),
    );
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('falha ao ler a pendência não abre o jogo; oferece tentar de novo', async () => {
    const { findByText } = render(<HomeScreen />);
    const quininha = await findByText('Quininha');
    (carregarVendaPendente as jest.Mock).mockRejectedValueOnce(new Error('disco')).mockResolvedValueOnce(null);
    fireEvent.press(quininha);
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(router.push).not.toHaveBeenCalled();

    tocarNoAlerta('Tentar novamente');

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({ pathname: '/aposta/dezenas', params: { filtroBanca: '2' } }),
    );
  });

  it('pendência de um jogo que sumiu da Home abre o carrinho para resolver', async () => {
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue([JOGOS[0]]);
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ chave: 'v-1', itens: [{ filtro_banca: 2 }] });
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('JB Zooloo'));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/aposta/preview'));
  });

  it('venda antiga sem filtro_banca conta como Jogo do Bicho', async () => {
    (carregarVendaPendente as jest.Mock).mockResolvedValue({ chave: 'v-1', itens: [{}] });
    const { findByText } = render(<HomeScreen />);
    fireEvent.press(await findByText('Lotinha'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect((Alert.alert as jest.Mock).mock.calls[0][1]).toContain('A última venda, de JB Zooloo');
  });

  describe('aviso da venda não confirmada', () => {
    const PENDENTE = { chave: 'v-1', itens: [{ filtro_banca: 1 }] };
    const lerDepois = () => {
      let responder;
      (carregarVendaPendente as jest.Mock).mockImplementationOnce(() => new Promise((ok) => (responder = ok)));
      return (v) => act(async () => responder(v));
    };
    const focar = () => act(async () => void mockFoco.cb());

    beforeEach(() => {
      mockUser = { id: '1', name: 'Ana' };
      (carregarVendaPendente as jest.Mock).mockReset().mockResolvedValue(null);
    });
    afterEach(() => {
      mockUser = null;
    });

    it('com o carrinho vazio, abre o Preview para resolver', async () => {
      (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
      const { findByTestId } = render(<HomeScreen />);
      fireEvent.press(await findByTestId('aviso-pendencia'));
      expect(router.push).toHaveBeenCalledWith('/aposta/preview');
    });

    it('ao voltar o foco relê: aparece com a pendência e some depois de resolvida', async () => {
      const { queryByTestId } = render(<HomeScreen />);
      await focar();
      expect(queryByTestId('aviso-pendencia')).toBeNull();

      (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
      await focar();
      expect(queryByTestId('aviso-pendencia')).toBeTruthy();

      (carregarVendaPendente as jest.Mock).mockResolvedValue(null);
      await focar();
      expect(queryByTestId('aviso-pendencia')).toBeNull();
    });

    it('venda enviada que fica pendente com a Home já em foco: o aviso aparece e some sem novo foco', async () => {
      const { queryByTestId, unmount } = render(<HomeScreen />);
      await act(async () => {});
      expect(queryByTestId('aviso-pendencia')).toBeNull();

      (carregarVendaPendente as jest.Mock).mockResolvedValue(PENDENTE);
      await act(async () => mockMudanca.fn());
      expect(queryByTestId('aviso-pendencia')).toBeTruthy();

      (carregarVendaPendente as jest.Mock).mockResolvedValue(null);
      await act(async () => mockMudanca.fn());
      expect(queryByTestId('aviso-pendencia')).toBeNull();
      unmount();
      expect(mockMudanca.fn).toBeNull();
    });

    it('leitura mais antiga que termina depois não vale sobre a mais nova', async () => {
      const responderAntiga = lerDepois();
      const { queryByTestId } = render(<HomeScreen />);
      await act(async () => mockMudanca.fn());
      await responderAntiga(PENDENTE);
      expect(queryByTestId('aviso-pendencia')).toBeNull();
    });

    it('falha na releitura não esconde o aviso', async () => {
      (carregarVendaPendente as jest.Mock).mockResolvedValueOnce(PENDENTE).mockRejectedValue(new Error('disco'));
      const { findByTestId, queryByTestId } = render(<HomeScreen />);
      await findByTestId('aviso-pendencia');
      await focar();
      expect(queryByTestId('aviso-pendencia')).toBeTruthy();
    });

    it('logout durante a leitura: a resposta da sessão anterior é ignorada, mesmo se o usuário volta', async () => {
      const responderAnterior = lerDepois();
      const { rerender, queryByTestId } = render(<HomeScreen />);
      mockUser = null;
      rerender(<HomeScreen />);
      mockUser = { id: '1', name: 'Ana' };
      rerender(<HomeScreen />);
      await act(async () => {});

      await responderAnterior(PENDENTE);

      expect(queryByTestId('aviso-pendencia')).toBeNull();
    });

    it('sair apaga o aviso: o mesmo usuário só o revê depois de uma leitura nova', async () => {
      (carregarVendaPendente as jest.Mock).mockResolvedValueOnce(PENDENTE);
      const { findByTestId, rerender, queryByTestId } = render(<HomeScreen />);
      await findByTestId('aviso-pendencia');
      mockUser = null;
      rerender(<HomeScreen />);
      (carregarVendaPendente as jest.Mock).mockRejectedValueOnce(new Error('disco'));
      mockUser = { id: '1', name: 'Ana' };
      rerender(<HomeScreen />);
      await act(async () => {});
      expect(queryByTestId('aviso-pendencia')).toBeNull();
    });

    it('aviso de um operador não aparece para o seguinte enquanto a leitura dele não termina', async () => {
      (carregarVendaPendente as jest.Mock).mockResolvedValueOnce(PENDENTE);
      const { findByTestId, rerender, queryByTestId } = render(<HomeScreen />);
      await findByTestId('aviso-pendencia');
      const responderB = lerDepois();
      mockUser = { id: '2', name: 'Bia' };
      rerender(<HomeScreen />);
      expect(queryByTestId('aviso-pendencia')).toBeNull();
      await responderB(null);
      expect(queryByTestId('aviso-pendencia')).toBeNull();
    });
  });

  it('saúda o operador que está logado pelo primeiro nome', () => {
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue([JOGOS[0]]);
    mockUser = { name: 'Maria das Dores' };
    expect(render(<HomeScreen />).getByText('Olá, Maria')).toBeTruthy();
    mockUser = null;
    expect(render(<HomeScreen />).getByText('Olá')).toBeTruthy();
  });
});

describe('HomeScreen — card principal', () => {
  let aoMudarEstado = [];
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers({ now: new Date(2026, 11, 28, 10), doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    aoMudarEstado = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
      aoMudarEstado.push(fn);
      return { remove: () => (aoMudarEstado = aoMudarEstado.filter((f) => f !== fn)) };
    });
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue(JOGOS);
    (carregarVendaPendente as jest.Mock).mockResolvedValue(null);
    mockFoco.todos.clear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('mostra "JB Zooloo" com a data do aparelho nas casas', async () => {
    const { getByText, getByLabelText } = render(<HomeScreen />);
    await act(async () => {});
    expect(getByText('JB Zooloo')).toBeTruthy();
    const casas = within(getByLabelText('Hoje, 28 de dezembro'));
    expect(casas.getAllByText(/^\d$/).map((d) => d.props.children)).toEqual(['2', '8', '1', '2']);
  });

  it('ao voltar do segundo plano no dia seguinte, a data acompanha', async () => {
    const { getByLabelText, queryByLabelText } = render(<HomeScreen />);
    await act(async () => {});
    jest.setSystemTime(new Date(2026, 11, 29, 7));
    await act(async () => aoMudarEstado.forEach((fn) => fn('background')));
    expect(getByLabelText('Hoje, 28 de dezembro')).toBeTruthy();
    await act(async () => aoMudarEstado.forEach((fn) => fn('active')));
    expect(getByLabelText('Hoje, 29 de dezembro')).toBeTruthy();
    expect(queryByLabelText('Hoje, 28 de dezembro')).toBeNull();
  });

  it('ao focar a tela no dia seguinte, a data acompanha', async () => {
    const { getByLabelText } = render(<HomeScreen />);
    await act(async () => {});
    jest.setSystemTime(new Date(2026, 11, 29, 7));
    await act(async () => mockFoco.todos.forEach((cb) => void cb()));
    expect(getByLabelText('Hoje, 29 de dezembro')).toBeTruthy();
  });

  it('sem o jogo 1 não há card principal e os três da grade aparecem', async () => {
    (ApostaService.listarJogos as jest.Mock).mockResolvedValue(JOGOS.slice(1));
    const { findByTestId, getByTestId, queryByTestId, queryByLabelText } = render(<HomeScreen />);
    expect(await findByTestId('jogo-QUI')).toBeTruthy();
    expect(getByTestId('jogo-SEN')).toBeTruthy();
    expect(getByTestId('jogo-LOT')).toBeTruthy();
    expect(queryByTestId('jogo-JB')).toBeNull();
    expect(queryByLabelText(/^Hoje, /)).toBeNull();
  });
});
