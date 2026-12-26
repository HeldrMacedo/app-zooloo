import { act, renderHook } from '@testing-library/react-native';
import { useRevelacao } from '@/components/revelacao/useRevelacao';
import type { RoteiroRevelacao } from '@/utils/revelacaoInstantanea';

const carta = (posicao: number) => ({
  posicao, numero: '1234', numeroValido: true, grupo: 9, grupoDescricao: 'Cobra', premiada: false,
});
const roteiro: RoteiroRevelacao = {
  itens: [{ modalidade: 'Milhar Instantânea', sigla: 'MINST', palpites: ['1234'], destaque: 'milhar', cartas: [carta(2), carta(1)] }],
  premioTotal: 0,
  ganhou: false,
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

// Cada `act()` cobre só uma fase: o efeito que agenda o próximo timeout só é re-executado
// depois que `act()` esvazia a fila de efeitos pendentes, então somar os ms de várias fases
// num único `advanceTimersByTime` dispara apenas o primeiro timer já agendado (ver Log de
// progresso da Task 7).
it('roda as fases pelo tempo de cada uma até o resumo', () => {
  const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
  expect(result.current.fase).toBe('verso');
  act(() => jest.advanceTimersByTime(300));
  expect(result.current.fase).toBe('girando');
  act(() => jest.advanceTimersByTime(900));
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(700));
  act(() => jest.advanceTimersByTime(400));
  expect(result.current.passo.carta).toBe(1);
  expect(result.current.fase).toBe('suspense');
  act(() => jest.advanceTimersByTime(800));
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(1500));
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(1250));
  act(() => jest.advanceTimersByTime(400));
  expect(result.current.passo.tela).toBe('resumo');
});

it('acelerar e próximo item', () => {
  const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
  act(() => result.current.acelerar());
  expect(result.current.fase).toBe('aberta');
  act(() => jest.advanceTimersByTime(400));
  act(() => jest.advanceTimersByTime(800));
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(1500));
  act(() => jest.advanceTimersByTime(300));
  act(() => jest.advanceTimersByTime(1250));
  act(() => jest.advanceTimersByTime(400));
  act(() => result.current.proximoItem());
  expect(result.current.passo.tela).toBe('fechamento');
});

it('modo C não tem timer', () => {
  const { result } = renderHook(() => useRevelacao(roteiro, 'C'));
  expect(result.current.passo.tela).toBe('resumo');
  act(() => jest.advanceTimersByTime(10000));
  expect(result.current.passo.tela).toBe('resumo');
});

describe('atraso de render não acumula no tempo do item', () => {
  // O relógio anda sem o timer rodar: é o render que demorou.
  const avancarComAtraso = (ms: number, atraso: number) =>
    act(() => {
      jest.advanceTimersByTime(ms);
      jest.setSystemTime(Date.now() + atraso);
    });

  it('a fase seguinte desconta o atraso', () => {
    const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
    avancarComAtraso(300, 100);
    expect(result.current.fase).toBe('girando');
    act(() => jest.advanceTimersByTime(799));
    expect(result.current.fase).toBe('girando');
    act(() => jest.advanceTimersByTime(1));
    expect(result.current.fase).toBe('bicho');
  });

  it('a rolagem fica inteira (som de cada trava) e o desconto passa para a carta aberta', () => {
    const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
    act(() => jest.advanceTimersByTime(300));
    act(() => jest.advanceTimersByTime(900));
    avancarComAtraso(300, 100);
    expect(result.current.fase).toBe('rolando');
    act(() => jest.advanceTimersByTime(699));
    expect(result.current.fase).toBe('rolando');
    act(() => jest.advanceTimersByTime(1));
    expect(result.current.fase).toBe('aberta');
    act(() => jest.advanceTimersByTime(299));
    expect(result.current.passo.carta).toBe(0);
    act(() => jest.advanceTimersByTime(1));
    expect(result.current.passo.carta).toBe(1);
  });

  it('carta premiada aberta não encurta: o selo e o tranco terminam', () => {
    const premiado = { ...roteiro, itens: [{ ...roteiro.itens[0], cartas: [{ ...carta(2), premiada: true }, carta(1)] }] };
    const { result } = renderHook(() => useRevelacao(premiado, 'A'));
    for (const ms of [300, 900, 300]) act(() => jest.advanceTimersByTime(ms));
    avancarComAtraso(700, 200);
    expect(result.current.fase).toBe('aberta');
    act(() => jest.advanceTimersByTime(399));
    expect(result.current.passo.carta).toBe(0);
    act(() => jest.advanceTimersByTime(1));
    expect(result.current.passo.carta).toBe(1);
  });

  it('app parado em segundo plano continua de onde parou, sem pular fases', () => {
    const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
    avancarComAtraso(300, 60000);
    expect(result.current.fase).toBe('girando');
    act(() => jest.advanceTimersByTime(699));
    expect(result.current.fase).toBe('girando');
  });
});
