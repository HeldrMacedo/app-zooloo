import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import RevelacaoInstantanea from '@/components/revelacao/RevelacaoInstantanea';
import { ehModoLeve } from '@/components/revelacao/efeitos';
import { fasesDaCarta, somDaFase, type RoteiroRevelacao } from '@/utils/revelacaoInstantanea';

jest.mock('@/services/PrinterService', () => ({
  PrinterService: { isInternalPrinterAvailable: jest.fn() },
}));

jest.mock('@/components/revelacao/efeitos', () => ({
  ...jest.requireActual('@/components/revelacao/efeitos'),
  ehModoLeve: jest.fn(() => Promise.resolve(false)),
  useSonsRevelacao: () => mockTocar,
  vibrar: jest.fn(),
  LOTTIE_MOEDAS: { fake: true },
  LOTTIE_RAIOS: { fake: true },
}));
const mockTocar = jest.fn();

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));

const carta = (posicao: number, premiada = false) => ({
  posicao, numero: String(1000 + posicao), numeroValido: true, grupo: posicao, grupoDescricao: 'Bicho', premiada,
});
const roteiro = (premioTotal = 0): RoteiroRevelacao => ({
  itens: [
    { modalidade: 'Milhar Instantânea', sigla: 'MINST', palpites: ['2545', '6545'], destaque: 'milhar', cartas: [carta(2), carta(1, true)] },
    { modalidade: 'Grupo Instantâneo', sigla: 'GINST', palpites: ['15'], destaque: 'grupo', cartas: [carta(1)] },
  ],
  premioTotal,
  ganhou: premioTotal > 0,
});

beforeEach(() => {
  jest.useFakeTimers();
  mockTocar.mockClear();
  (useReducedMotion as jest.Mock).mockReturnValue(false);
  (ehModoLeve as jest.Mock).mockResolvedValue(false);
});
afterEach(() => jest.useRealTimers());

it('modo C abre o primeiro item com tudo visível e navega até o fechamento', async () => {
  const onConcluir = jest.fn();
  const { getByText, getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro(12.5)} modo="C" onConcluir={onConcluir} />);
  expect(getByText('Milhar Instantânea — 2545, 6545')).toBeTruthy();
  expect(getByText('Item 1/2')).toBeTruthy();
  expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  expect(getByTestId('carta-premiada-1')).toBeTruthy();
  expect(getByTestId('revelacao-proximo')).toHaveTextContent('Próximo item (2/2)');

  fireEvent.press(getByTestId('revelacao-proximo'));
  expect(getByText('Grupo Instantâneo — 15')).toBeTruthy();
  expect(getByTestId('revelacao-proximo')).toHaveTextContent('Ver resultado');

  fireEvent.press(getByTestId('revelacao-proximo'));
  expect(getByText('Parabéns!')).toBeTruthy();
  act(() => jest.advanceTimersByTime(1000));
  expect(getByTestId('revelacao-premio')).toHaveTextContent('R$ 12,50');
  expect(mockTocar).toHaveBeenCalledWith('vitoria');

  fireEvent.press(getByTestId('revelacao-ver-pule'));
  expect(onConcluir).toHaveBeenCalledTimes(1);
});

it('sem prêmio: "Não foi desta vez!"', async () => {
  const { getByTestId, getByText } = render(<RevelacaoInstantanea roteiro={roteiro(0)} modo="C" onConcluir={jest.fn()} />);
  await act(async () => {});
  fireEvent.press(getByTestId('revelacao-proximo'));
  fireEvent.press(getByTestId('revelacao-proximo'));
  expect(getByText('Não foi desta vez! Tente a sorte novamente!')).toBeTruthy();
  expect(mockTocar).toHaveBeenCalledWith('neutro');
});

it('modo A revela carta a carta, com som por fase, e toque acelera', async () => {
  const { getByTestId, queryByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  await act(async () => {});
  expect(queryByTestId('carta-numero-2')).toBeNull();
  act(() => jest.advanceTimersByTime(300));
  expect(mockTocar).toHaveBeenCalledWith('giro');
  fireEvent.press(getByTestId('revelacao-toque'));
  expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  act(() => jest.advanceTimersByTime(400));
  expect(mockTocar).toHaveBeenCalledWith('rufar'); // 1º prêmio começa com suspense
  expect(queryByTestId('revelacao-efeito-1')).toBeNull();
  // Cada `act()` cobre só uma fase: o efeito que agenda o próximo timeout só roda depois que
  // `act()` esvazia a fila de efeitos pendentes (mesma observação da Task 7, ver Log de
  // progresso da Task 8).
  act(() => jest.advanceTimersByTime(800)); // suspense
  act(() => jest.advanceTimersByTime(300)); // verso: começa o giro
  expect(getByTestId('revelacao-efeito-1')).toBeTruthy();
  act(() => jest.advanceTimersByTime(1500)); // girando
  act(() => jest.advanceTimersByTime(300)); // bicho
  act(() => jest.advanceTimersByTime(1250)); // rolando
  act(() => jest.advanceTimersByTime(400)); // aberta
  expect(getByTestId('revelacao-proximo')).toBeTruthy();
});

it('pular duas vezes chama onConcluir uma vez', () => {
  const onConcluir = jest.fn();
  const { getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={onConcluir} />);
  fireEvent.press(getByTestId('revelacao-pular'));
  fireEvent.press(getByTestId('revelacao-pular'));
  expect(onConcluir).toHaveBeenCalledTimes(1);
});

// Índice da fase: 0–4 na carta do 2º, 5–10 na do 1º (que começa no suspense), 11 no resumo.
const FASES = [...fasesDaCarta(2), ...fasesDaCarta(1)];
it.each([...FASES.map((f, i) => [i, f.fase] as const), [FASES.length, 'resumo'] as const])(
  'pular na etapa %i (%s) conclui uma vez',
  async (etapa) => {
    const onConcluir = jest.fn();
    const { getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={onConcluir} />);
    await act(async () => {});
    for (const { ms } of FASES.slice(0, etapa)) act(() => jest.advanceTimersByTime(ms));
    // Prova que chegou na etapa: o som dela (nas que têm som) ou o botão do resumo.
    const som = FASES[etapa] && somDaFase(FASES[etapa].fase, carta(etapa < 5 ? 2 : 1, etapa >= 5));
    if (som) expect(mockTocar).toHaveBeenLastCalledWith(som);
    if (etapa === FASES.length) expect(getByTestId('revelacao-proximo')).toBeTruthy();
    expect(onConcluir).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('revelacao-pular'));
    act(() => jest.advanceTimersByTime(10000));
    expect(onConcluir).toHaveBeenCalledTimes(1);
  },
);

it('POS: sem Lottie no 1º prêmio', async () => {
  (ehModoLeve as jest.Mock).mockResolvedValue(true);
  const { queryByTestId, getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  await act(async () => {});
  fireEvent.press(getByTestId('revelacao-toque'));
  act(() => jest.advanceTimersByTime(400)); // pousa a 2ª
  act(() => jest.advanceTimersByTime(800)); // suspense do 1º
  act(() => jest.advanceTimersByTime(300)); // verso do 1º
  expect(queryByTestId('revelacao-efeito-1')).toBeNull();
  // Sem vagalumes nem raios girando: fica o brilho parado.
  expect(queryByTestId('revelacao-vagalumes')).toBeNull();
  expect(queryByTestId('revelacao-raios')).toBeNull();
  act(() => jest.advanceTimersByTime(1500)); // girando
  expect(queryByTestId('revelacao-brilho')).toBeTruthy();
});

it('modo A no celular: vagalumes, placa e raios no 1º prêmio, sem escurecer a floresta', async () => {
  const { getByTestId, getByText, queryByTestId, queryByText } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  await act(async () => {});
  expect(getByTestId('revelacao-vagalumes')).toBeTruthy();
  expect(queryByText('1º PRÊMIO')).toBeNull(); // 2º prêmio: sem suspense
  fireEvent.press(getByTestId('revelacao-toque'));
  act(() => jest.advanceTimersByTime(400)); // pousa a 2ª
  expect(getByText('1º PRÊMIO')).toBeTruthy();
  expect(queryByTestId('revelacao-escuro')).toBeNull();
  expect(queryByTestId('revelacao-raios')).toBeNull();
  act(() => jest.advanceTimersByTime(800)); // suspense
  act(() => jest.advanceTimersByTime(300)); // verso
  expect(getByTestId('revelacao-raios')).toBeTruthy();
});

it('moedas só na vitória animada; modo C e derrota ficam sem', async () => {
  const ateFechamento = (r: RoteiroRevelacao, modo: 'A' | 'C') => {
    const tela = render(<RevelacaoInstantanea roteiro={r} modo={modo} onConcluir={jest.fn()} />);
    for (let item = 0; item < 2; item++) {
      for (let i = 0; i < 20 && !tela.queryByTestId('revelacao-proximo'); i++) act(() => jest.advanceTimersByTime(1500));
      fireEvent.press(tela.getByTestId('revelacao-proximo'));
    }
    return tela;
  };
  expect(ateFechamento(roteiro(10), 'A').getByTestId('revelacao-moedas')).toBeTruthy();
  expect(ateFechamento(roteiro(10), 'C').queryByTestId('revelacao-moedas')).toBeNull();
  expect(ateFechamento(roteiro(0), 'A').queryByTestId('revelacao-moedas')).toBeNull();
});

it('reduzir animações transforma A em C', () => {
  (useReducedMotion as jest.Mock).mockReturnValue(true);
  const { getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  expect(getByTestId('revelacao-proximo')).toBeTruthy();
});

it('erro de render cai no onConcluir', () => {
  const onConcluir = jest.fn();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const quebrado = { ...roteiro(), itens: [{ ...roteiro().itens[0], cartas: null as never }] };
  render(<RevelacaoInstantanea roteiro={quebrado} modo="C" onConcluir={onConcluir} />);
  expect(onConcluir).toHaveBeenCalledTimes(1);
});

describe('som por trava de dígito (A34)', () => {
  const travas = () => mockTocar.mock.calls.filter(([som]) => som === 'trava').length;
  const ateRolar = async () => {
    const tela = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
    await act(async () => {});
    for (const ms of [300, 900, 300]) act(() => jest.advanceTimersByTime(ms));
    expect(mockTocar).toHaveBeenLastCalledWith('tique');
    return tela;
  };

  it('um clack no instante em que cada dígito trava', async () => {
    await ateRolar();
    act(() => jest.advanceTimersByTime(299));
    expect(travas()).toBe(0);
    act(() => jest.advanceTimersByTime(1));
    expect(travas()).toBe(1);
    act(() => jest.advanceTimersByTime(120));
    expect(travas()).toBe(2);
    act(() => jest.advanceTimersByTime(240));
    expect(travas()).toBe(4);
  });

  it('tocar na tela cancela os clacks que faltam', async () => {
    const { getByTestId } = await ateRolar();
    act(() => jest.advanceTimersByTime(300));
    fireEvent.press(getByTestId('revelacao-toque'));
    act(() => jest.advanceTimersByTime(399));
    expect(travas()).toBe(1);
    expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  });

  it('sair no meio da rolagem não toca mais nada', async () => {
    const { unmount } = await ateRolar();
    act(() => jest.advanceTimersByTime(300));
    unmount();
    mockTocar.mockClear();
    act(() => jest.advanceTimersByTime(10000));
    expect(mockTocar).not.toHaveBeenCalled();
  });
});
