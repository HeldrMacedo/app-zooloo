import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { fontFamily } from '@/assets/styles/fontFamily';
import GradeDezenas from '@/components/aposta/GradeDezenas';

function renderGrade(props: Partial<React.ComponentProps<typeof GradeDezenas>> = {}) {
  const onAlternar = jest.fn();
  const utils = render(
    <GradeDezenas grade={80} marcadas={['07', '22']} limite={13} onAlternar={onAlternar} {...props} />,
  );
  return { ...utils, onAlternar };
}

describe('GradeDezenas', () => {
  it('desenha uma célula por dezena da cartela, de 01 até o tamanho', () => {
    const { getByTestId, queryByTestId } = renderGrade({ grade: 25 });
    expect(getByTestId('dezena-01')).toBeTruthy();
    expect(getByTestId('dezena-25')).toBeTruthy();
    expect(queryByTestId('dezena-26')).toBeNull();
    expect(queryByTestId('dezena-00')).toBeNull();
  });

  it('expõe as marcadas como checkbox marcado', () => {
    const { getByTestId } = renderGrade();
    expect(getByTestId('dezena-07').props.accessibilityState).toEqual({ checked: true, disabled: false });
    expect(getByTestId('dezena-08').props.accessibilityState).toEqual({ checked: false, disabled: false });
    expect(getByTestId('dezena-07').props.accessibilityLabel).toBe('Dezena 07');
  });

  it('a marcada se distingue também pelo peso do número, não só pela cor', () => {
    const { getByText } = renderGrade();
    const fonte = (dezena: string) => StyleSheet.flatten(getByText(dezena).props.style).fontFamily;
    expect(fonte('07')).toBe(fontFamily.forte);
    expect(fonte('08')).toBe(fontFamily.texto);
  });

  it('toque avisa qual dezena foi alternada', () => {
    const { getByTestId, onAlternar } = renderGrade();
    fireEvent.press(getByTestId('dezena-08'));
    expect(onAlternar).toHaveBeenCalledWith('08');
  });

  it('com a cartela cheia, as não marcadas ficam desativadas e as marcadas continuam tocáveis', () => {
    const { getByTestId, onAlternar } = renderGrade({ marcadas: ['01', '02'], limite: 2 });
    expect(getByTestId('dezena-03').props.accessibilityState).toEqual({ checked: false, disabled: true });
    fireEvent.press(getByTestId('dezena-03'));
    expect(onAlternar).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('dezena-02'));
    expect(onAlternar).toHaveBeenCalledWith('02');
  });
});
