import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { coresClaras as cores } from '@/assets/styles/cores';
import CartaResultado from '@/components/revelacao/CartaResultado';
import type { Destaque } from '@/utils/revelacaoInstantanea';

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
  const borda = { borderColor: cores.revelacao.dourado };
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

describe('número em casas na carta grande', () => {
  const casas = (tela: ReturnType<typeof render>) => [0, 1, 2, 3].map((i) => tela.getByTestId(`carta-casa-1-${i}`, { includeHiddenElements: true }));
  const abrir = (destaque: Destaque, extra = {}) =>
    render(<CartaResultado carta={carta} destaque={destaque} fase="aberta" animada={false} leve={false} {...extra} />);
  const contorno = { backgroundColor: 'transparent', borderColor: cores.revelacao.textoCarta };
  const cheia = { backgroundColor: cores.revelacao.textoCarta };
  const laranja = { backgroundColor: cores.destaque };

  it('quatro casas de 36 px que cabem na carta, com o número lido inteiro', () => {
    const tela = abrir('milhar');
    casas(tela).forEach((c, i) => {
      expect(c).toHaveStyle({ width: 36, height: 36 });
      expect(c).toHaveTextContent('2545'[i]);
    });
    expect(tela.getByLabelText('2545')).toBeTruthy();
  });

  it.each([
    ['milhar', [cheia, cheia, cheia, laranja]],
    ['centena', [contorno, cheia, cheia, laranja]],
    ['dezena', [contorno, contorno, cheia, laranja]],
    // Grupo não marca dígito: nenhum fica apagado.
    ['grupo', [cheia, cheia, cheia, laranja]],
  ] as const)('%s: fora da parte apostada fica só o contorno; a última é laranja', (destaque, estilos) => {
    casas(abrir(destaque)).forEach((c, i) => expect(c).toHaveStyle(estilos[i]));
  });

  it('os dígitos rolam dentro das mesmas casas, sem entregar o número ao leitor de tela', () => {
    const tela = abrir('centena', { fase: 'rolando', animada: true });
    casas(tela).forEach((c, i) => expect(c).toHaveStyle([contorno, cheia, cheia, laranja][i]));
    expect(tela.queryByTestId('carta-numero-1')).toBeNull();
    expect(tela.queryByLabelText('2545', { includeHiddenElements: true })).toBeNull();
  });

  it('número fora do formato e carta pequena continuam em texto', () => {
    const invalida = abrir('milhar', { carta: { ...carta, numero: '12a', numeroValido: false } });
    expect(invalida.queryByTestId('carta-casa-1-0')).toBeNull();
    expect(invalida.getByTestId('carta-numero-1')).toHaveTextContent('12a');
    invalida.unmount();
    const pequena = abrir('centena', { pequena: true });
    expect(pequena.queryByTestId('carta-casa-1-0')).toBeNull();
    expect(pequena.getByTestId('carta-numero-1')).toHaveStyle({ color: cores.revelacao.textoApagado });
    expect(pequena.getByText('545')).toHaveStyle({ color: cores.revelacao.textoCarta });
  });
});

it('grupo com dois dígitos na carta grande e selo "Premiado"', () => {
  const { getByText, getByTestId } = render(
    <CartaResultado carta={{ ...carta, grupo: 7, grupoDescricao: 'Carneiro' }} destaque="milhar" fase="aberta" animada={false} leve />,
  );
  expect(getByText('07 · Carneiro')).toBeTruthy();
  expect(getByTestId('carta-premiada-1')).toHaveTextContent('Premiado');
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
