import { PrinterService } from '@/services/PrinterService';
import type { Som } from '@/utils/revelacaoInstantanea';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import type { LottieViewProps } from 'lottie-react-native';
import { useCallback, useEffect, useRef } from 'react';
import type { ImageSourcePropType } from 'react-native';

/** Tipo real aceito pela prop `source` do `LottieView` (brief dizia `object`; ver Log de progresso). */
type FonteLottie = LottieViewProps['source'];

/**
 * Assets da revelação. Todos opcionais: sem o arquivo, a carta cai no texto, o fundo na cor e o
 * efeito no brilho estático. A arte entra acrescentando o `require` aqui (origem e licença em
 * assets/revelacao/LICENCAS.md).
 */
export const IMAGEM_BICHO: Partial<Record<number, ImageSourcePropType>> = {};
export const IMAGEM_VERSO: ImageSourcePropType | null = null;
export const IMAGEM_FUNDO: ImageSourcePropType | null = null;
export const LOTTIE_MOEDAS: FonteLottie | null = null;
export const LOTTIE_RAIOS: FonteLottie | null = null;
/** Cortes de efeitos do Pixabay (origem e licença em assets/revelacao/LICENCAS.md). */
const SONS: Partial<Record<Som, number>> = {
  giro: require('@/assets/revelacao/sons/giro.mp3'),
  tique: require('@/assets/revelacao/sons/tique.mp3'),
  trava: require('@/assets/revelacao/sons/trava.mp3'),
  acerto: require('@/assets/revelacao/sons/acerto.mp3'),
  rufar: require('@/assets/revelacao/sons/rufar.mp3'),
  fanfarra: require('@/assets/revelacao/sons/fanfarra.mp3'),
  vitoria: require('@/assets/revelacao/sons/vitoria.mp3'),
  neutro: require('@/assets/revelacao/sons/neutro.mp3'),
};

/**
 * Emoji do grupo enquanto a arte das 25 cabeças não chega (`IMAGEM_BICHO` tem prioridade).
 * Glifo do sistema: sem arquivo e sem licença. Aparelho sem o glifo mostra um quadrado.
 */
export const EMOJI_BICHO: Partial<Record<number, string>> = {
  1: '🐦', 2: '🦅', 3: '🐴', 4: '🦋', 5: '🐶', 6: '🐐', 7: '🐏', 8: '🐫', 9: '🐍', 10: '🐰',
  11: '🐎', 12: '🐘', 13: '🐓', 14: '🐱', 15: '🐊', 16: '🦁', 17: '🐵', 18: '🐷', 19: '🦚', 20: '🦃',
  21: '🐂', 22: '🐯', 23: '🐻', 24: '🦌', 25: '🐮',
};

/** Maquineta POS (impressora interna CloudPOS): revelação sem Lottie nem sombra animada. */
export const ehModoLeve = (): Promise<boolean> => PrinterService.isInternalPrinterAvailable();

/** Toca os sons da revelação; falha de áudio nunca interrompe a animação. */
export function useSonsRevelacao(): (som: Som) => void {
  const players = useRef<Partial<Record<Som, ReturnType<typeof createAudioPlayer>>>>({});

  useEffect(() => {
    // Modo silencioso do aparelho vale.
    setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
    const atuais = players.current;
    // Pré-carrega na abertura: o primeiro giro não pode sair atrasado.
    (Object.keys(SONS) as Som[]).forEach((som) => {
      try {
        atuais[som] = createAudioPlayer(SONS[som]);
      } catch {
        // sem esse som: o resto segue
      }
    });
    return () => {
      Object.values(atuais).forEach((p) => {
        try {
          p?.remove();
        } catch {
          // player já liberado
        }
      });
    };
  }, []);

  return useCallback((som: Som) => {
    const arquivo = SONS[som];
    if (arquivo === undefined) return;
    try {
      const player = players.current[som] ?? createAudioPlayer(arquivo);
      players.current[som] = player;
      // seekTo devolve Promise (pode rejeitar fora do try/catch síncrono); nunca deve travar o som.
      player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      // sem som: segue a animação
    }
  }, []);
}

export function vibrar(forte: boolean): void {
  const promessa = forte
    ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  promessa.catch(() => {});
}
