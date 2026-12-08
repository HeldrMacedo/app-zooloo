import { PrinterService } from '@/services/PrinterService';
import type { Som } from '@/utils/revelacaoInstantanea';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef } from 'react';
import type { ImageSourcePropType } from 'react-native';

/**
 * Assets da revelação. Todos opcionais: sem o arquivo, a carta cai no texto, o fundo na cor e o
 * efeito no brilho estático. A arte entra acrescentando o `require` aqui (origem e licença em
 * assets/revelacao/LICENCAS.md).
 */
export const IMAGEM_BICHO: Partial<Record<number, ImageSourcePropType>> = {};
export const IMAGEM_VERSO: ImageSourcePropType | null = null;
export const IMAGEM_FUNDO: ImageSourcePropType | null = null;
export const LOTTIE_MOEDAS: object | null = null;
export const LOTTIE_RAIOS: object | null = null;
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
      player.seekTo(0);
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
