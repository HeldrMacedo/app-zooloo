import * as NavigationBar from 'expo-navigation-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useTema } from '@/hooks/use-tema';

/**
 * Fundo da janela e ícones da barra de navegação (Android) conforme o tema.
 * Com edge-to-edge a barra é transparente: quem pinta a faixa é o `Screen` ou o `TabBarBackground`.
 */
export function useSystemBars() {
  const { cores, escuro } = useTema();

  useEffect(() => {
    // Sem módulo nativo (web) não há o que pintar.
    void SystemUI.setBackgroundColorAsync(cores.fundo).catch(() => {});
    if (Platform.OS === 'android') {
      void NavigationBar.setButtonStyleAsync(escuro ? 'light' : 'dark').catch(() => {});
    }
  }, [cores, escuro]);
}
