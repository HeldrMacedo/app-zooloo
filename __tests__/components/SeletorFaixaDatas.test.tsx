import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { coresClaras, coresEscuras } from '@/assets/styles/cores';
import { SeletorFaixaDatas } from '@/components/SeletorFaixaDatas';
import { useColorScheme } from '@/hooks/use-color-scheme';

jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'light') }));
const tema = (esquema: 'light' | 'dark') => (useColorScheme as jest.Mock).mockReturnValue(esquema);
beforeEach(() => tema('light'));

const HOJE = '2026-12-15';

function abrir(props: Partial<React.ComponentProps<typeof SeletorFaixaDatas>> = {}) {
  const onAplicar = jest.fn();
  const onFechar = jest.fn();
  const utils = render(<SeletorFaixaDatas hoje={HOJE} onAplicar={onAplicar} onFechar={onFechar} {...props} />);
  const tocar = (dia: string) => fireEvent.press(utils.getByTestId(`calendario-faixa.day_${dia}`));
  const aplicar = () => fireEvent.press(utils.getByText('Aplicar'));
  return { ...utils, onAplicar, onFechar, tocar, aplicar };
}

describe('SeletorFaixaDatas', () => {
  it('sem data escolhida não aplica', () => {
    const { aplicar, onAplicar } = abrir();
    aplicar();
    expect(onAplicar).not.toHaveBeenCalled();
  });

  it('dois toques escolhem início e fim', () => {
    const { tocar, aplicar, onAplicar, getByText } = abrir();
    tocar('2026-12-03');
    tocar('2026-12-10');
    expect(getByText('03/12/2026 a 10/12/2026')).toBeTruthy();
    aplicar();
    expect(onAplicar).toHaveBeenCalledWith('2026-12-03', '2026-12-10');
  });

  it('um toque só vale como um dia', () => {
    const { tocar, aplicar, onAplicar } = abrir();
    tocar('2026-12-03');
    aplicar();
    expect(onAplicar).toHaveBeenCalledWith('2026-12-03', '2026-12-03');
  });

  it('tocar antes do início, ou depois de fechar a faixa, recomeça a escolha', () => {
    const { tocar, aplicar, onAplicar } = abrir();
    tocar('2026-12-10');
    tocar('2026-12-03');
    tocar('2026-12-05');
    aplicar();
    expect(onAplicar).toHaveBeenLastCalledWith('2026-12-03', '2026-12-05');
    tocar('2026-12-08');
    aplicar();
    expect(onAplicar).toHaveBeenLastCalledWith('2026-12-08', '2026-12-08');
  });

  it('dia futuro não é escolhido', () => {
    const { tocar, aplicar, onAplicar } = abrir();
    tocar('2026-12-16');
    aplicar();
    expect(onAplicar).not.toHaveBeenCalled();
  });

  it('abre na faixa atual e recusa mais de 31 dias', () => {
    const { tocar, aplicar, onAplicar, getByText } = abrir({ inicio: '2026-11-01', fim: '2026-12-15' });
    expect(getByText('Escolha no máximo 31 dias.')).toBeTruthy();
    aplicar();
    expect(onAplicar).not.toHaveBeenCalled();
    tocar('2026-12-01');
    aplicar();
    expect(onAplicar).toHaveBeenCalledWith('2026-12-01', '2026-12-01');
  });

  it('trocar o tema com o calendário aberto muda a cor do fundo e mantém a escolha', () => {
    const { tocar, getByTestId, getByText, rerender } = abrir();
    tocar('2026-12-03');
    const fundo = () => StyleSheet.flatten(getByTestId('calendario-faixa').props.style).backgroundColor;
    expect(fundo()).toBe(coresClaras.superficie);
    tema('dark');
    rerender(<SeletorFaixaDatas hoje={HOJE} onAplicar={jest.fn()} onFechar={jest.fn()} />);
    expect(fundo()).toBe(coresEscuras.superficie);
    expect(getByText('03/12/2026')).toBeTruthy();
  });

  it('Fechar não aplica nada', () => {
    const { getByText, onAplicar, onFechar } = abrir();
    fireEvent.press(getByText('Fechar'));
    expect(onFechar).toHaveBeenCalled();
    expect(onAplicar).not.toHaveBeenCalled();
  });
});
