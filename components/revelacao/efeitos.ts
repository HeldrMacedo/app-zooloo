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
const SONS: Partial<Record<Som, number>> = {};

/** Maquineta POS (impressora interna CloudPOS): revelação sem Lottie nem sombra animada. */
export const ehModoLeve = (): Promise<boolean> => PrinterService.isInternalPrinterAvailable();

/** Toca os sons da revelação; falha de áudio nunca interrompe a animação. */
export function useSonsRevelacao(): (som: Som) => void {
  const players = useRef<Partial<Record<Som, ReturnType<typeof createAudioPlayer>>>>({});

  useEffect(() => {
    // Modo silencioso do aparelho vale.
    setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
    const atuais = players.current;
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
