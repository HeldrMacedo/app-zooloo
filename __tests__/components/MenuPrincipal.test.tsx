// @ts-nocheck
import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MenuPrincipal } from '../../components/MenuPrincipal';
import { MENU_SECOES, secoesVisiveis } from '../../constants/menu-itens';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 0, right: 0, bottom: 0, left: 0 })),
}));

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { Ionicons: (props) => React.createElement(Text, null, props.name) };
});

describe('MenuPrincipal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('não mostra itens quando fechado', () => {
    const { queryByText } = render(<MenuPrincipal visivel={false} onFechar={jest.fn()} />);
    expect(queryByText('Relatórios')).toBeNull();
  });

  it('lista a seção Relatórios com Caixa, Movimento, Comissão e Fechamento do dia', () => {
    const { getByText } = render(<MenuPrincipal visivel onFechar={jest.fn()} />);
    expect(getByText('Relatórios')).toBeTruthy();
    expect(getByText('Caixa')).toBeTruthy();
    expect(getByText('Movimento')).toBeTruthy();
    expect(getByText('Comissão')).toBeTruthy();
  });

  it('item sem rota fica desabilitado ("Em breve") e não navega nem fecha', () => {
    const onFechar = jest.fn();
    const secoes = [{ titulo: 'Teste', itens: [{ id: 'y', titulo: 'Item Y', icone: 'cash-outline' }] }];
    const { getByText } = render(<MenuPrincipal visivel onFechar={onFechar} secoes={secoes} />);
    expect(getByText('Em breve')).toBeTruthy();
    fireEvent.press(getByText('Item Y'));
    expect(router.push).not.toHaveBeenCalled();
    expect(onFechar).not.toHaveBeenCalled();
  });

  it('itens de relatório abrem as telas de Caixa, Movimento e Comissão', () => {
    const onFechar = jest.fn();
    const { getByText } = render(<MenuPrincipal visivel onFechar={onFechar} />);
    fireEvent.press(getByText('Caixa'));
    fireEvent.press(getByText('Movimento'));
    fireEvent.press(getByText('Comissão'));
    fireEvent.press(getByText('Fechamento do dia'));
    fireEvent.press(getByText('Resultados'));
    expect(router.push).toHaveBeenNthCalledWith(1, '/relatorios/caixa');
    expect(router.push).toHaveBeenNthCalledWith(2, '/relatorios/movimento');
    expect(router.push).toHaveBeenNthCalledWith(3, '/relatorios/comissao');
    expect(router.push).toHaveBeenNthCalledWith(4, '/relatorios/fechamento');
    expect(router.push).toHaveBeenNthCalledWith(5, '/relatorios/resultados');
  });

  it('item com rota navega e fecha o menu', () => {
    const onFechar = jest.fn();
    const secoes = [
      { titulo: 'Teste', itens: [{ id: 'x', titulo: 'Item X', icone: 'cash-outline', rota: '/x' }] },
    ];
    const { getByText } = render(<MenuPrincipal visivel onFechar={onFechar} secoes={secoes} />);
    fireEvent.press(getByText('Item X'));
    expect(onFechar).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith('/x');
  });

  it('botão fechar chama onFechar', () => {
    const onFechar = jest.fn();
    const { getByLabelText } = render(<MenuPrincipal visivel onFechar={onFechar} />);
    fireEvent.press(getByLabelText('Fechar menu'));
    expect(onFechar).toHaveBeenCalled();
  });

  it('todo item padrão tem id único', () => {
    const ids = MENU_SECOES.flatMap((s) => s.itens.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ordena seções e itens em ordem alfabética (pt-BR), ignorando acento', () => {
    const secoes = [
      {
        titulo: 'Zeta',
        itens: [{ id: 'z', titulo: 'Zebra', icone: 'cash-outline', rota: '/z' }],
      },
      {
        titulo: 'Alfa',
        itens: [
          { id: 'm', titulo: 'Movimento', icone: 'cash-outline', rota: '/m' },
          { id: 'c2', titulo: 'Comissão', icone: 'cash-outline', rota: '/c2' },
          { id: 'c1', titulo: 'Caixa', icone: 'cash-outline', rota: '/c1' },
        ],
      },
    ];
    const { getAllByTestId, getAllByText } = render(
      <MenuPrincipal visivel onFechar={jest.fn()} secoes={secoes} />,
    );
    expect(getAllByTestId(/^menu-item-/).map((n) => n.props.testID)).toEqual([
      'menu-item-c1',
      'menu-item-c2',
      'menu-item-m',
      'menu-item-z',
    ]);
    expect(getAllByText(/^(Alfa|Zeta)$/).map((n) => n.props.children)).toEqual(['Alfa', 'Zeta']);
  });

  it('itens padrão já saem em ordem alfabética', () => {
    const { getAllByTestId } = render(<MenuPrincipal visivel onFechar={jest.fn()} />);
    const ids = getAllByTestId(/^menu-item-/).map((n) => n.props.testID.replace('menu-item-', ''));
    const porTitulo = (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR');
    // Seções em ordem alfabética e, dentro de cada uma, itens em ordem alfabética.
    const esperado = [...secoesVisiveis(MENU_SECOES, false)]
      .sort(porTitulo)
      .flatMap((s) => [...s.itens].sort(porTitulo).map((i) => i.id));
    expect(ids).toEqual(esperado);
  });

  it('respeita a área segura inferior (barra de navegação do celular)', () => {
    useSafeAreaInsets.mockReturnValue({ top: 0, right: 0, bottom: 48, left: 0 });
    const { getByTestId } = render(<MenuPrincipal visivel onFechar={jest.fn()} />);
    const estilo = StyleSheet.flatten(getByTestId('menu-folha').props.style);
    expect(estilo.paddingBottom).toBeGreaterThanOrEqual(48 + 16);
  });

  describe('seção Coleta (só coletor)', () => {
    it('vendedor não vê a seção Coleta por padrão', () => {
      const { queryByText } = render(<MenuPrincipal visivel onFechar={jest.fn()} />);
      expect(queryByText('Coleta')).toBeNull();
      expect(queryByText('Saldos dos pontos')).toBeNull();
    });

    it('secoesVisiveis esconde seções somenteColetor de quem não é coletor', () => {
      expect(secoesVisiveis(MENU_SECOES, false).map((s) => s.titulo)).not.toContain('Coleta');
      expect(secoesVisiveis(MENU_SECOES, true).map((s) => s.titulo)).toContain('Coleta');
      expect(secoesVisiveis(MENU_SECOES, true).map((s) => s.titulo)).toContain('Relatórios');
    });

    it('coletor vê Saldos, Lote e Lançamentos do dia e cada item abre sua tela', () => {
      const { getByText } = render(
        <MenuPrincipal visivel onFechar={jest.fn()} secoes={secoesVisiveis(MENU_SECOES, true)} />,
      );
      fireEvent.press(getByText('Saldos dos pontos'));
      fireEvent.press(getByText('Lançamento em lote'));
      fireEvent.press(getByText('Lançamentos do dia'));
      expect(router.push).toHaveBeenNthCalledWith(1, '/coleta');
      expect(router.push).toHaveBeenNthCalledWith(2, '/coleta/lote');
      expect(router.push).toHaveBeenNthCalledWith(3, '/coleta/lancamentos');
    });
  });
});
