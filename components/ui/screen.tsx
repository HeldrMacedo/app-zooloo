import { useSystemBars } from '@/hooks/use-system-bars';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Presets de faixas do sistema por tipo de navegação:
 * - default: top + bottom (login, modal fullscreen)
 * - withHeader: só bottom (Stack com header nativo no top)
 * - withTabBar: só top (a faixa inferior fica no TabBarBackground)
 * - none: sem faixas (controle manual)
 */
const BAR_PRESETS = {
  default: { top: true, bottom: true },
  withHeader: { top: false, bottom: true },
  withTabBar: { top: true, bottom: false },
  none: { top: false, bottom: false },
} as const;

export type ScreenSafePreset = keyof typeof BAR_PRESETS;

export type ScreenProps = {
  children: ReactNode;
  /**
   * Quais faixas do sistema pintar.
   * @default 'default'
   */
  safe?: ScreenSafePreset;
  /** Cor da faixa de cima (status bar). Default: fundo da tela. A de baixo é sempre o fundo. */
  systemBarColor?: string;
  /** Ícones da status bar: `light` (brancos) sobre cor escura. Default: conforme o tema. */
  systemBarStyle?: 'light' | 'dark';
  /**
   * Estilos do **conteúdo** (padding, justify, background, etc.).
   * Nunca aplicar padding no shell externo — isso encolhia as faixas do sistema.
   */
  contentStyle?: StyleProp<ViewStyle>;
  /** Estilo do container externo (faixas + conteúdo). */
  style?: StyleProp<ViewStyle>;
};

/**
 * Altura do teclado acima da barra de navegação. Só no Android: com edge-to-edge o `adjustResize` do manifest não encolhe
 * a janela, e o que ficasse atrás do teclado não teria como rolar. No iOS as telas usam `KeyboardAvoidingView`.
 */
function useAlturaTeclado() {
  const [altura, setAltura] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const abriu = Keyboard.addListener('keyboardDidShow', (e) => setAltura(e.endCoordinates.height));
    const fechou = Keyboard.addListener('keyboardDidHide', () => setAltura(0));
    return () => {
      abriu.remove();
      fechou.remove();
    };
  }, []);
  return altura;
}

/**
 * Container de tela com safe area e faixas coloridas nas barras do sistema.
 * As faixas top/bottom ficam sempre edge-to-edge (largura total da tela).
 *
 * O `SafeAreaProvider` vive apenas na raiz (`app/_layout.tsx`). Um provider
 * aninhado aqui remedia o proprio frame ja inset e devolvia insets ~zero para
 * os filhos. Ao renderizar `Screen` dentro de um `<Modal>` (janela nova no
 * Android), envolva com `<SafeAreaProvider>` no proprio Modal.
 */
export function Screen({
  children,
  safe = 'default',
  systemBarColor,
  systemBarStyle,
  contentStyle,
  style,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { cores, escuro } = useTema();
  const bars = BAR_PRESETS[safe];
  const alturaTeclado = useAlturaTeclado();

  useSystemBars();

  return (
    <View style={[styles.shell, style]}>
      {/* backgroundColor e no-op sob edge-to-edge: as faixas abaixo pintam a cor. */}
      <StatusBar style={systemBarStyle ?? (escuro ? 'light' : 'dark')} />

      {bars.top ? (
        <View style={{ height: insets.top, backgroundColor: systemBarColor ?? cores.fundo }} />
      ) : null}

      <View style={[styles.content, contentStyle]}>{children}</View>

      {bars.bottom ? (
        <View style={{ height: insets.bottom + alturaTeclado, backgroundColor: cores.fundo }} />
      ) : null}
    </View>
  );
}

const useStyles = criarEstilos((cores) => ({
  shell: { flex: 1, backgroundColor: cores.fundo },
  content: { flex: 1, backgroundColor: cores.fundo },
}));
