import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { coresClaras, coresEscuras } from '@/assets/styles/cores';
import SeletorDataSorteio from '@/components/aposta/SeletorDataSorteio';
import { useColorScheme } from '@/hooks/use-color-scheme';

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));
const tema = (esquema: 'light' | 'dark') => (useColorScheme as jest.Mock).mockReturnValue(esquema);
beforeEach(() => tema('light'));

const HOJE = '2026-11-15';
const DATAS = ['2026-11-15', '2026-11-17'];

function renderSeletor(props: Partial<React.ComponentProps<typeof SeletorDataSorteio>> = {}) {
  const onSelecionar = jest.fn();
  const onFechar = jest.fn();
  const utils = render(
    <SeletorDataSorteio
      visible
      datasDisponiveis={DATAS}
      dataSelecionada={HOJE}
      hoje={HOJE}
      onSelecionar={onSelecionar}
      onFechar={onFechar}
      {...props}
    />,
  );
  return { ...utils, onSelecionar, onFechar };
}

function tocarDia(getByTestId: (id: string) => any, dateString: string) {
  fireEvent.press(getByTestId(`calendario-sorteio.day_${dateString}`));
}

describe('SeletorDataSorteio', () => {
  it('renderiza o calendário quando visível', () => {
    const { getByTestId } = renderSeletor();
    expect(getByTestId('seletor-data-sorteio')).toBeTruthy();
    expect(getByTestId('calendario-sorteio')).toBeTruthy();
  });

  it('tocar num dia disponível chama onSelecionar com AAAA-MM-DD', () => {
    const { getByTestId, onSelecionar } = renderSeletor();
    tocarDia(getByTestId, '2026-11-17');
    expect(onSelecionar).toHaveBeenCalledWith('2026-11-17');
  });

  it('tocar num dia sem sorteio não chama onSelecionar', () => {
    const { getByTestId, onSelecionar } = renderSeletor();
    tocarDia(getByTestId, '2026-11-16');
    expect(onSelecionar).not.toHaveBeenCalled();
  });

  it('tocar num dia anterior a hoje não chama onSelecionar', () => {
    const { getByTestId, onSelecionar } = renderSeletor({ datasDisponiveis: ['2026-11-14', ...DATAS] });
    tocarDia(getByTestId, '2026-11-14');
    expect(onSelecionar).not.toHaveBeenCalled();
  });

  it('botão Fechar chama onFechar', () => {
    const { getByTestId, onFechar } = renderSeletor();
    fireEvent.press(getByTestId('fechar-seletor-data'));
    expect(onFechar).toHaveBeenCalled();
  });

  it('abre o calendário no mês da data selecionada', () => {
    const { getByText } = renderSeletor({ datasDisponiveis: ['2026-12-03'], dataSelecionada: '2026-12-03' });
    expect(getByText(/Dezembro 2026/, { includeHiddenElements: true })).toBeTruthy();
  });

  it('trocar o tema com o calendário aberto muda a cor do fundo e do dia escolhido', () => {
    const props = { visible: true, datasDisponiveis: DATAS, dataSelecionada: HOJE, hoje: HOJE, onSelecionar: jest.fn(), onFechar: jest.fn() };
    const { getByTestId, getByText, rerender } = render(<SeletorDataSorteio {...props} />);
    const cor = () => [
      StyleSheet.flatten(getByTestId('calendario-sorteio').props.style).backgroundColor,
      StyleSheet.flatten(getByText('15').props.style).color,
    ];
    expect(cor()).toEqual([coresClaras.superficie, coresClaras.botaoTexto]);
    tema('dark');
    rerender(<SeletorDataSorteio {...props} />);
    expect(cor()).toEqual([coresEscuras.superficie, coresEscuras.botaoTexto]);
  });

  it('sem data selecionada abre no mês de hoje', () => {
    const { getByText } = renderSeletor({ dataSelecionada: null });
    expect(getByText(/Novembro 2026/, { includeHiddenElements: true })).toBeTruthy();
  });
});
