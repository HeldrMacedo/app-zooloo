import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

/** Do aparelho, não do operador: sair da conta não apaga. */
const TEMA_KEY = '@zooloo/tema';

const ESQUEMA = { automatico: null, claro: 'light', escuro: 'dark' } as const;

/** `automatico` segue o aparelho; antes do Android 10 não há tema do sistema e ele fica claro. */
export type PreferenciaTema = keyof typeof ESQUEMA;

/** Nunca lança: sem escolha válida, automático. */
export async function carregarPreferenciaTema(): Promise<PreferenciaTema> {
  try {
    const salva = await AsyncStorage.getItem(TEMA_KEY);
    return salva === 'claro' || salva === 'escuro' ? salva : 'automatico';
  } catch {
    return 'automatico';
  }
}

/** O `useColorScheme` já reflete a escolha. */
export function aplicarPreferenciaTema(preferencia: PreferenciaTema): void {
  // No web o react-native-web não tem `setColorScheme`: vale sempre o tema do navegador.
  Appearance.setColorScheme?.(ESQUEMA[preferencia]);
}

export async function salvarPreferenciaTema(preferencia: PreferenciaTema): Promise<void> {
  await AsyncStorage.setItem(TEMA_KEY, preferencia);
}
