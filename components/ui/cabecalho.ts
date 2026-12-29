import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { fontFamily } from '@/assets/styles/fontFamily';
import { useTema } from '@/hooks/use-tema';

/** `screenOptions` das pilhas com cabeçalho nativo. */
export function useOpcoesCabecalho(): NativeStackNavigationOptions {
  const { cores } = useTema();
  return {
    headerStyle: { backgroundColor: cores.fundo },
    headerTintColor: cores.texto,
    headerTitleStyle: { fontFamily: fontFamily.titulo },
    headerShadowVisible: false,
  };
}
