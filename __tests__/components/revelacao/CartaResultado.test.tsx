import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { colors } from '@/assets/styles/colors';
import CartaResultado from '@/components/revelacao/CartaResultado';

jest.mock('@/services/PrinterService', () => ({
  PrinterService: { isInternalPrinterAvailable: jest.fn() },
}));

const carta = { posicao: 1, numero: '2545', numeroValido: true, grupo: 12, grupoDescricao: 'Elefante', premiada: true };

it('aberta mostra posição, número, grupo e selo da premiada', () => {
  const { getByTestId, getByText } = render(
    <CartaResultado carta={carta} destaque="centena" fase="aberta" animada={false} leve={false} />,
  );
  expect(getByText('1º')).toBeTruthy();
  expect(getByTestId('carta-numero-1')).toHaveTextContent('2545');
  expect(getByText('12 · Elefante')).toBeTruthy();
  expect(getByTestId('carta-premiada-1')).toBeTruthy();
});

it('sem premiação não tem selo', () => {
  const { queryByTestId } = render(
    <CartaResultado carta={{ ...carta, premiada: false }} destaque="milhar" fase="aberta" animada={false} leve />,
  );
  expect(queryByTestId('carta-premiada-1')).toBeNull();
});

it('mostra a imagem do bicho; se ela não carregar, o número do grupo (nunca um quadrado)', () => {
  const { getByTestId, queryByTestId } = render(
    <CartaResultado carta={carta} destaque="milhar" fase="aberta" animada={false} leve />,
  );
  expect(queryByTestId('carta-bicho-texto-1')).toBeNull();
  fireEvent(getByTestId('carta-bicho-imagem-1'), 'error');
  expect(queryByTestId('carta-bicho-imagem-1')).toBeNull();
  expect(getByTestId('carta-bicho-texto-1')).toHaveTextContent('12');
});

it('grupo sem imagem mostra o número; sem grupo, traço', () => {
  const { getByTestId, rerender } = render(
    <CartaResultado carta={{ ...carta, grupo: 99 }} destaque="milhar" fase="aberta" animada={false} leve />,
  );
  expect(getByTestId('carta-bicho-texto-1')).toHaveTextContent('99');
  rerender(<CartaResultado carta={{ ...carta, grupo: null }} destaque="milhar" fase="aberta" animada={false} leve />);
  expect(getByTestId('carta-bicho-texto-1')).toHaveTextContent('—');
});

it('moldura dourada na premiada e sempre no 1º prêmio aberto', () => {
  const borda = { borderColor: colors.revelacao.dourado };
  const { getByTestId, rerender } = render(
    <CartaResultado carta={{ ...carta, premiada: false }} destaque="milhar" fase="aberta" animada={false} leve />,
  );
  const frente = () => getByTestId('carta-frente-1');
  expect(frente()).toHaveStyle(borda);
  rerender(<CartaResultado carta={{ ...carta, posicao: 3, premiada: false }} destaque="milhar" fase="aberta" animada={false} leve />);
  expect(getByTestId('carta-frente-3')).not.toHaveStyle(borda);
  rerender(<CartaResultado carta={{ ...carta, posicao: 3 }} destaque="milhar" fase="aberta" animada={false} leve />);
  expect(getByTestId('carta-frente-3')).toHaveStyle(borda);
});

it('suspense, pulso da premiada e modo leve renderizam sem quebrar', () => {
  const { rerender, getByTestId } = render(
    <CartaResultado carta={carta} destaque="milhar" fase="suspense" animada leve={false} />,
  );
  rerender(<CartaResultado carta={carta} destaque="milhar" fase="girando" animada leve={false} />);
  rerender(<CartaResultado carta={carta} destaque="milhar" fase="aberta" animada leve={false} pulsar />);
  expect(getByTestId('carta-premiada-1')).toBeTruthy();
  rerender(<CartaResultado carta={carta} destaque="milhar" fase="suspense" animada leve />);
  expect(getByTestId('carta-1')).toBeTruthy();
});

it('antes de rolar não mostra o número; selo só quando aberta', () => {
  const { queryByTestId } = render(
    <CartaResultado carta={carta} destaque="milhar" fase="bicho" animada leve={false} />,
  );
  expect(queryByTestId('carta-numero-1')).toBeNull();
  expect(queryByTestId('carta-premiada-1')).toBeNull();
});

it('número fora do formato aparece como veio, mesmo rolando', () => {
  const { getByTestId } = render(
    <CartaResultado carta={{ ...carta, numero: '12a', numeroValido: false }} destaque="milhar" fase="rolando" animada leve={false} />,
  );
  expect(getByTestId('carta-numero-1')).toHaveTextContent('12a');
});

it('a parte não apostada fica num cinza apagado; a marcada, na cor cheia (sem opacity aninhado)', () => {
  const { getByTestId, getByText } = render(
    <CartaResultado carta={carta} destaque="centena" fase="aberta" animada={false} leve={false} />,
  );
  expect(getByTestId('carta-numero-1')).toHaveStyle({ color: colors.gray[500] });
  expect(getByTestId('carta-numero-1')).not.toHaveStyle({ opacity: expect.anything() });
  expect(getByText('545')).toHaveStyle({ color: colors.revelacao.textoCarta });
  expect(getByText('545')).not.toHaveStyle({ opacity: expect.anything() });
});

it('carta pequena usa fontes menores pra não cortar bicho, placa e grupo', () => {
  const { getByTestId, getByText } = render(
    <CartaResultado carta={{ ...carta, grupo: 99 }} destaque="milhar" fase="aberta" animada={false} leve={false} pequena />,
  );
  expect(getByTestId('carta-bicho-texto-1')).toHaveStyle({ fontSize: 20 });
  expect(getByText('1º')).toHaveStyle({ fontSize: 10 });
  expect(getByText('99 · Elefante')).toHaveStyle({ fontSize: 9 });
});

it('carta pequena reserva o espaço da placa: o bicho não fica por baixo dela', () => {
  const { getByTestId } = render(
    <CartaResultado carta={{ ...carta, premiada: false }} destaque="milhar" fase="aberta" animada={false} leve={false} pequena />,
  );
  expect(getByTestId('carta-bicho-1')).toHaveStyle({ height: 30, marginTop: 14 });
  // Padding na frente encolhe a moldura (altura em %) e deixa uma faixa clara embaixo.
  expect(getByTestId('carta-frente-1')).not.toHaveStyle({ paddingTop: expect.anything() });
});

it('carta pequena premiada reserva o rodapé do selo: ele não cobre o grupo', () => {
  const { getByTestId, getByText, rerender } = render(
    <CartaResultado carta={carta} destaque="milhar" fase="aberta" animada={false} leve={false} pequena />,
  );
  expect(getByText('12 · Elefante')).toHaveStyle({ marginBottom: 10 });
  expect(getByTestId('carta-bicho-1')).toHaveStyle({ height: 24 });
  rerender(
    <CartaResultado carta={{ ...carta, premiada: false }} destaque="milhar" fase="aberta" animada={false} leve={false} pequena />,
  );
  expect(getByTestId('carta-bicho-1')).toHaveStyle({ height: 30 });
});
