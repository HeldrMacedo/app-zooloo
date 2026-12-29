import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { aplicarPreferenciaTema, carregarPreferenciaTema, salvarPreferenciaTema } from '@/services/preferenciaTema';

describe('preferenciaTema', () => {
  beforeEach(() => AsyncStorage.clear());

  it('sem valor salvo é automático', async () => {
    expect(await carregarPreferenciaTema()).toBe('automatico');
  });

  it('valor desconhecido é automático', async () => {
    await salvarPreferenciaTema('roxo' as never);
    expect(await carregarPreferenciaTema()).toBe('automatico');
  });

  it('leitura que falha é automático', async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('disco'));
    expect(await carregarPreferenciaTema()).toBe('automatico');
  });

  it.each(['automatico', 'claro', 'escuro'] as const)('salva e carrega %s', async (preferencia) => {
    await salvarPreferenciaTema(preferencia);
    expect(await carregarPreferenciaTema()).toBe(preferencia);
  });

  it.each([
    ['automatico', null],
    ['claro', 'light'],
    ['escuro', 'dark'],
  ] as const)('aplicar %s pede %s ao aparelho', (preferencia, esquema) => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    aplicarPreferenciaTema(preferencia);
    expect(setColorScheme).toHaveBeenCalledWith(esquema);
    setColorScheme.mockRestore();
  });
});
