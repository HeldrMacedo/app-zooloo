import { renderHook } from '@testing-library/react-native';
import { coresClaras, coresEscuras } from '@/assets/styles/cores';
import { criarEstilos, useTema } from '@/hooks/use-tema';

let mockEsquema: 'light' | 'dark' | null = 'light';
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: () => mockEsquema }));

describe('useTema', () => {
  it.each([
    ['light', coresClaras, false],
    ['dark', coresEscuras, true],
    [null, coresClaras, false],
  ] as const)('esquema %s', (esquema, cores, escuro) => {
    mockEsquema = esquema;
    expect(renderHook(() => useTema()).result.current).toEqual({ cores, escuro });
  });
});

describe('criarEstilos', () => {
  it('roda a fábrica uma vez por tema e troca as cores com ele', () => {
    const fabrica = jest.fn((cores: typeof coresClaras) => ({ caixa: { backgroundColor: cores.fundo } }));
    const useStyles = criarEstilos(fabrica);
    mockEsquema = 'light';
    const { result, rerender } = renderHook(() => useStyles());
    const claro = result.current;
    expect(claro.caixa.backgroundColor).toBe(coresClaras.fundo);

    rerender({});
    expect(result.current).toBe(claro);

    mockEsquema = 'dark';
    rerender({});
    expect(result.current.caixa.backgroundColor).toBe(coresEscuras.fundo);

    mockEsquema = 'light';
    rerender({});
    expect(result.current).toBe(claro);
    expect(fabrica).toHaveBeenCalledTimes(2);
  });
});
