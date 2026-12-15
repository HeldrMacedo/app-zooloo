// @ts-nocheck
import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import BilhetesScreen from '../../app/(tabs)/bilhetes';
import { BilheteService } from '@/services/bilheteService';

jest.mock('@/services/bilheteService', () => ({
  BilheteService: { lista: jest.fn() },
}));

const mockFoco = { cb: null, focar: () => mockFoco.cb() };

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    router: { push: jest.fn() },
    // Executa o efeito no foco como no app (aqui: ao montar) e guarda o callback para
    // simular a volta à aba (`mockFoco.focar()`).
    useFocusEffect: (cb) => {
      mockFoco.cb = cb;
      React.useEffect(cb, [cb]);
    },
  };
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

const bilhete = (over = {}) => ({
  jb_id: 10,
  bilhete_numero: 12,
  data_hora: '2026-11-29 10:05:33',
  total_bilhete: 8,
  comissao_valor: 0.8,
  cancelado: 'N',
  string_autorizacao: 'AB12CD34',
  sorteios_ids: '1,2',
  nome_cliente: null,
  ...over,
});

const resposta = (bilhetes, over = {}) => ({
  total: bilhetes.length,
  pagina: 1,
  por_pagina: 20,
  bilhetes,
  ...over,
});

describe('BilhetesScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('carrega os bilhetes de hoje, todos, página 1', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([bilhete()]));

    const { findByText } = render(<BilhetesScreen />);

    expect(await findByText('Bilhete 000012')).toBeTruthy();
    expect(await findByText('R$ 8,00')).toBeTruthy();
    expect(BilheteService.lista).toHaveBeenCalledWith(
      expect.objectContaining({ situacao: 'todos', pagina: 1 }),
    );
    const { dataInicio, dataFim } = BilheteService.lista.mock.calls[0][0];
    expect(dataInicio).toBe(dataFim);
  });

  it('marca bilhete cancelado', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([bilhete({ cancelado: 'S' })]));
    const { findByText } = render(<BilhetesScreen />);
    expect(await findByText('CANCELADO')).toBeTruthy();
  });

  it('recarrega desde a página 1 ao trocar a situação', async () => {
    BilheteService.lista
      .mockResolvedValueOnce(resposta([bilhete()]))
      .mockResolvedValueOnce(resposta([bilhete({ jb_id: 11, bilhete_numero: 13, cancelado: 'S' })]));

    const { findByText, getByText, queryByText } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    fireEvent.press(getByText('Cancelados'));

    expect(await findByText('Bilhete 000013')).toBeTruthy();
    expect(queryByText('Bilhete 000012')).toBeNull();
    expect(BilheteService.lista).toHaveBeenLastCalledWith(
      expect.objectContaining({ situacao: 'cancelados', pagina: 1 }),
    );
  });

  it('chip "Premiados" filtra no backend', async () => {
    BilheteService.lista.mockResolvedValue(resposta([bilhete()]));
    const { findByText, getByText } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');
    fireEvent.press(getByText('Premiados'));
    await waitFor(() =>
      expect(BilheteService.lista).toHaveBeenLastCalledWith(
        expect.objectContaining({ situacao: 'premiados', pagina: 1 }),
      ),
    );
  });

  it('voltar ao filtro anterior antes da resposta não prende a tela no carregamento', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([bilhete()]));
    const { findByText, getByText, queryByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    let responderPremiados;
    BilheteService.lista
      .mockReturnValueOnce(new Promise((r) => (responderPremiados = r)))
      .mockResolvedValueOnce(resposta([bilhete()]));
    fireEvent.press(getByText('Premiados'));
    fireEvent.press(getByText('Todos'));
    await act(async () => responderPremiados(resposta([bilhete({ jb_id: 99, bilhete_numero: 99 })])));

    expect(await findByText('Bilhete 000012')).toBeTruthy();
    expect(queryByTestId('loading-indicator')).toBeNull();
  });

  it('voltar à aba com a próxima página em curso não trava a paginação', async () => {
    const pagina = (n, over = {}) =>
      resposta([bilhete({ jb_id: n, bilhete_numero: n })], { total: 3, pagina: n, por_pagina: 1, ...over });
    BilheteService.lista.mockResolvedValueOnce(pagina(1));
    const { findByText, getByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000001');

    BilheteService.lista.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => getByTestId('lista-bilhetes').props.onEndReached());
    BilheteService.lista.mockResolvedValueOnce(pagina(1)).mockResolvedValueOnce(pagina(2));
    await act(async () => mockFoco.focar());
    await act(async () => getByTestId('lista-bilhetes').props.onEndReached());

    expect(await findByText('Bilhete 000002')).toBeTruthy();
  });

  describe('faixa de datas livre', () => {
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 11, 15, 12), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    });
    afterEach(() => jest.useRealTimers());

    const escolher = (utils, ...dias) => {
      dias.forEach((d) => fireEvent.press(utils.getByTestId(`calendario-faixa.day_${d}`)));
      fireEvent.press(utils.getByText('Aplicar'));
    };

    it('consulta as datas escolhidas, mostra a faixa no chip e troca de faixa recarrega', async () => {
      BilheteService.lista.mockResolvedValue(resposta([bilhete()]));
      const utils = render(<BilhetesScreen />);
      await utils.findByText('Bilhete 000012');

      fireEvent.press(utils.getByText('Período...'));
      escolher(utils, '2026-12-03', '2026-12-10');
      await waitFor(() =>
        expect(BilheteService.lista).toHaveBeenLastCalledWith(
          expect.objectContaining({ dataInicio: '2026-12-03', dataFim: '2026-12-10', pagina: 1 }),
        ),
      );

      fireEvent.press(await utils.findByText('03/12/2026 a 10/12/2026'));
      escolher(utils, '2026-12-05');
      await waitFor(() =>
        expect(BilheteService.lista).toHaveBeenLastCalledWith(
          expect.objectContaining({ dataInicio: '2026-12-05', dataFim: '2026-12-05', pagina: 1 }),
        ),
      );
    });

    it('fechar o calendário mantém o período atual', async () => {
      BilheteService.lista.mockResolvedValue(resposta([bilhete()]));
      const utils = render(<BilhetesScreen />);
      await utils.findByText('Bilhete 000012');
      fireEvent.press(utils.getByText('Período...'));
      fireEvent.press(utils.getByText('Fechar'));
      expect(utils.queryByTestId('seletor-faixa-datas')).toBeNull();
      expect(BilheteService.lista).toHaveBeenCalledTimes(1);
    });
  });

  it('recarrega ao trocar o período', async () => {
    BilheteService.lista.mockResolvedValue(resposta([bilhete()]));
    const { findByText, getByText } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    fireEvent.press(getByText('7 dias'));

    await waitFor(() => expect(BilheteService.lista).toHaveBeenCalledTimes(2));
    const { dataInicio, dataFim } = BilheteService.lista.mock.calls[1][0];
    expect(dataInicio < dataFim).toBe(true);
  });

  it('carrega a próxima página ao chegar no fim e acrescenta à lista', async () => {
    BilheteService.lista
      .mockResolvedValueOnce(resposta([bilhete()], { total: 2, por_pagina: 1 }))
      .mockResolvedValueOnce(
        resposta([bilhete({ jb_id: 11, bilhete_numero: 13 })], { total: 2, pagina: 2, por_pagina: 1 }),
      );

    const { findByText, getByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    fireEvent(getByTestId('lista-bilhetes'), 'endReached');

    expect(await findByText('Bilhete 000013')).toBeTruthy();
    expect(await findByText('Bilhete 000012')).toBeTruthy();
    expect(BilheteService.lista).toHaveBeenLastCalledWith(expect.objectContaining({ pagina: 2 }));
  });

  it('não pede página extra quando já carregou tudo', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([bilhete()]));
    const { findByText, getByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    fireEvent(getByTestId('lista-bilhetes'), 'endReached');

    expect(BilheteService.lista).toHaveBeenCalledTimes(1);
  });

  it('abre o detalhe do bilhete tocado', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([bilhete()]));
    const { findByText } = render(<BilhetesScreen />);

    fireEvent.press(await findByText('Bilhete 000012'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/bilhete/[id]', params: { id: '10' } });
  });

  it('"Ler QR" abre o leitor de bilhete', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([]));
    const { findByTestId } = render(<BilhetesScreen />);

    fireEvent.press(await findByTestId('abrir-leitor'));

    expect(router.push).toHaveBeenCalledWith('/bilhete/ler');
  });

  it('mostra estado vazio', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([]));
    const { findByText } = render(<BilhetesScreen />);
    expect(await findByText('Nenhum bilhete no período.')).toBeTruthy();
  });

  it('mostra o erro do backend e permite tentar de novo', async () => {
    BilheteService.lista
      .mockRejectedValueOnce(new Error('Usuário não autenticado'))
      .mockResolvedValueOnce(resposta([bilhete()]));

    const { findByText, getByText } = render(<BilhetesScreen />);
    expect(await findByText('Usuário não autenticado')).toBeTruthy();

    fireEvent.press(getByText('Tentar Novamente'));

    expect(await findByText('Bilhete 000012')).toBeTruthy();
  });

  it('ao voltar do detalhe atualiza as páginas em tela sem limpar a lista', async () => {
    BilheteService.lista
      .mockResolvedValueOnce(resposta([bilhete()], { total: 3, por_pagina: 1 }))
      .mockResolvedValueOnce(
        resposta([bilhete({ jb_id: 11, bilhete_numero: 13 })], { total: 3, pagina: 2, por_pagina: 1 }),
      );

    const { findByText, getByTestId, queryByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');
    fireEvent(getByTestId('lista-bilhetes'), 'endReached');
    await findByText('Bilhete 000013');

    let resolverPagina1;
    BilheteService.lista
      .mockImplementationOnce(() => new Promise((r) => (resolverPagina1 = r)))
      .mockResolvedValueOnce(
        resposta([bilhete({ jb_id: 11, bilhete_numero: 13, cancelado: 'S' })], {
          total: 3, pagina: 2, por_pagina: 1,
        }),
      );

    act(() => mockFoco.focar());

    // Lista continua em tela, sem spinner de carregamento inicial.
    expect(queryByTestId('loading-indicator')).toBeNull();
    expect(await findByText('Bilhete 000013')).toBeTruthy();

    await act(async () => {
      resolverPagina1(resposta([bilhete()], { total: 3, por_pagina: 1 }));
    });

    expect(await findByText('CANCELADO')).toBeTruthy();
    expect(await findByText('Bilhete 000012')).toBeTruthy();
    expect(BilheteService.lista.mock.calls.slice(2).map((c) => c[0].pagina)).toEqual([1, 2]);
  });

  it('erro ao paginar aparece no rodapé e "Tentar novamente" repete a página', async () => {
    BilheteService.lista
      .mockResolvedValueOnce(resposta([bilhete()], { total: 2, por_pagina: 1 }))
      .mockRejectedValueOnce(new Error('Sem conexão'))
      .mockResolvedValueOnce(
        resposta([bilhete({ jb_id: 11, bilhete_numero: 13 })], { total: 2, pagina: 2, por_pagina: 1 }),
      );

    const { findByText, getByTestId, getByText, queryByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    fireEvent(getByTestId('lista-bilhetes'), 'endReached');

    expect(await findByText('Sem conexão')).toBeTruthy();
    expect(getByText('Bilhete 000012')).toBeTruthy();

    fireEvent.press(getByText('Tentar novamente'));

    expect(await findByText('Bilhete 000013')).toBeTruthy();
    expect(queryByTestId('erro-rodape')).toBeNull();
    expect(BilheteService.lista).toHaveBeenLastCalledWith(expect.objectContaining({ pagina: 2 }));
  });

  it('erro no pull-to-refresh com itens em tela aparece no rodapé', async () => {
    BilheteService.lista
      .mockResolvedValueOnce(resposta([bilhete()]))
      .mockRejectedValueOnce(new Error('Sem conexão'));

    const { findByText, getByTestId, getByText } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    await act(async () => {
      getByTestId('lista-bilhetes').props.refreshControl.props.onRefresh();
    });

    expect(await findByText('Sem conexão')).toBeTruthy();
    expect(getByText('Bilhete 000012')).toBeTruthy();
  });

  it('não repete bilhete que reaparece na página seguinte', async () => {
    BilheteService.lista
      .mockResolvedValueOnce(resposta([bilhete()], { total: 3, por_pagina: 1 }))
      .mockResolvedValueOnce(
        resposta([bilhete(), bilhete({ jb_id: 11, bilhete_numero: 13 })], {
          total: 3, pagina: 2, por_pagina: 1,
        }),
      );

    const { findByText, getByTestId, getAllByText } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');
    fireEvent(getByTestId('lista-bilhetes'), 'endReached');
    await findByText('Bilhete 000013');

    expect(getAllByText('Bilhete 000012')).toHaveLength(1);
  });

  it('não pede página seguinte durante o pull-to-refresh', async () => {
    BilheteService.lista.mockResolvedValueOnce(resposta([bilhete()], { total: 2, por_pagina: 1 }));

    const { findByText, getByTestId } = render(<BilhetesScreen />);
    await findByText('Bilhete 000012');

    BilheteService.lista.mockImplementationOnce(() => new Promise(() => {}));
    act(() => {
      getByTestId('lista-bilhetes').props.refreshControl.props.onRefresh();
    });
    fireEvent(getByTestId('lista-bilhetes'), 'endReached');

    expect(BilheteService.lista).toHaveBeenCalledTimes(2);
    expect(BilheteService.lista).toHaveBeenLastCalledWith(expect.objectContaining({ pagina: 1 }));
  });
});
