import AsyncStorage from '@react-native-async-storage/async-storage';

type Modulo = typeof import('../../services/coletaChaves') & { ApiError: typeof import('../../services/apiClient').ApiError };

/** Recarrega o módulo (zera o cache em memória), como num reinício do app; o AsyncStorage fica. */
const recarregar = (): Modulo => {
  let m: Modulo | undefined;
  jest.isolateModules(() => {
    // ApiError do mesmo registro de módulos: `instanceof` não cruza registros isolados.
    m = { ...require('../../services/coletaChaves'), ApiError: require('../../services/apiClient').ApiError };
  });
  return m as Modulo;
};

describe('coletaChaves', () => {
  let c: Modulo;

  beforeEach(async () => {
    await AsyncStorage.clear();
    c = recarregar();
  });

  it('assinatura usa ponto, tipo e valor em centavos (sem observação)', () => {
    expect(c.assinaturaLancamento(3, 'coleta', 10.5)).toBe('3|coleta|1050');
    expect(c.assinaturaLancamento(3, 'coleta', 0.1 + 0.2)).toBe('3|coleta|30');
  });

  it('a mesma assinatura reusa a chave até ser liberada', async () => {
    const a = await c.chaveDaTentativa('1|coleta|1000');
    expect(await c.chaveDaTentativa('1|coleta|1000')).toBe(a);
    expect(await c.chaveDaTentativa('1|coleta|1200')).not.toBe(a);

    await c.liberarChaves(['1|coleta|1000']);
    expect(await c.chaveDaTentativa('1|coleta|1000')).not.toBe(a);
  });

  it('chave pendente sobrevive a reiniciar o app', async () => {
    const a = await c.chaveDaTentativa('1|coleta|1000');
    const depois = recarregar();
    expect(await depois.chaveDaTentativa('1|coleta|1000')).toBe(a);
  });

  it('chave pendente vale por 24 horas', async () => {
    const t0 = 1_000_000;
    const a = await c.chaveDaTentativa('x', t0);
    expect(await c.chaveDaTentativa('x', t0 + 23 * 3_600_000)).toBe(a);
    expect(await c.chaveDaTentativa('x', t0 + c.VALIDADE_CHAVE_MS)).not.toBe(a);
  });

  it('storage corrompido não impede gerar chave', async () => {
    await AsyncStorage.setItem('zooloo.coleta.chaves-pendentes', '{quebrado');
    const m = recarregar();
    expect(await m.chaveDaTentativa('y')).toMatch(/^c-/);
  });

  it('podeTerSidoGravado: só 4xx garante que nada foi gravado', () => {
    expect(c.podeTerSidoGravado(new c.ApiError(0, 'Tempo de conexão esgotado.'))).toBe(true);
    expect(c.podeTerSidoGravado(new c.ApiError(500, 'erro'))).toBe(true);
    expect(c.podeTerSidoGravado(new Error('qualquer'))).toBe(true);
    expect(c.podeTerSidoGravado(new c.ApiError(422, 'regra'))).toBe(false);
    expect(c.podeTerSidoGravado(new c.ApiError(401, 'sessão'))).toBe(false);
  });
});
