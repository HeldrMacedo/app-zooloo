import { PrinterService } from '@/services/PrinterService';
import type { Som } from '@/utils/revelacaoInstantanea';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import type { LottieViewProps } from 'lottie-react-native';
import { useCallback, useEffect, useRef } from 'react';
import type { ImageSourcePropType } from 'react-native';

/** Tipo real aceito pela prop `source` do `LottieView` (brief dizia `object`; ver Log de progresso). */
type FonteLottie = LottieViewProps['source'];

/** Arte da revelação (origem e licença em assets/revelacao/LICENCAS.md). `require` estático: exigência do Metro. */
export const IMAGEM_BICHO: Partial<Record<number, ImageSourcePropType>> = {
  1: require('@/assets/revelacao/bichos/01.webp'),
  2: require('@/assets/revelacao/bichos/02.webp'),
  3: require('@/assets/revelacao/bichos/03.webp'),
  4: require('@/assets/revelacao/bichos/04.webp'),
  5: require('@/assets/revelacao/bichos/05.webp'),
  6: require('@/assets/revelacao/bichos/06.webp'),
  7: require('@/assets/revelacao/bichos/07.webp'),
  8: require('@/assets/revelacao/bichos/08.webp'),
  9: require('@/assets/revelacao/bichos/09.webp'),
  10: require('@/assets/revelacao/bichos/10.webp'),
  11: require('@/assets/revelacao/bichos/11.webp'),
  12: require('@/assets/revelacao/bichos/12.webp'),
  13: require('@/assets/revelacao/bichos/13.webp'),
  14: require('@/assets/revelacao/bichos/14.webp'),
  15: require('@/assets/revelacao/bichos/15.webp'),
  16: require('@/assets/revelacao/bichos/16.webp'),
  17: require('@/assets/revelacao/bichos/17.webp'),
  18: require('@/assets/revelacao/bichos/18.webp'),
  19: require('@/assets/revelacao/bichos/19.webp'),
  20: require('@/assets/revelacao/bichos/20.webp'),
  21: require('@/assets/revelacao/bichos/21.webp'),
  22: require('@/assets/revelacao/bichos/22.webp'),
  23: require('@/assets/revelacao/bichos/23.webp'),
  24: require('@/assets/revelacao/bichos/24.webp'),
  25: require('@/assets/revelacao/bichos/25.webp'),
};
export const IMAGEM_MOLDURA: ImageSourcePropType = require('@/assets/revelacao/moldura.webp');
export const IMAGEM_VERSO: ImageSourcePropType = require('@/assets/revelacao/verso.webp');
export const IMAGEM_FUNDO: ImageSourcePropType = require('@/assets/revelacao/fundo-floresta.webp');
export const IMAGEM_RAIOS: ImageSourcePropType = require('@/assets/revelacao/raios.webp');
/** Opcionais: sem o arquivo, fica o efeito desenhado em código. */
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

/** Maquineta POS (impressora interna CloudPOS): revelação sem Lottie nem sombra animada. */
export const ehModoLeve = (): Promise<boolean> => PrinterService.isInternalPrinterAvailable();

/** Toca os sons da revelação; falha de áudio nunca interrompe a animação. */
export function useSonsRevelacao(): (som: Som) => void {
  const players = useRef<Partial<Record<Som, ReturnType<typeof createAudioPlayer>>>>({});

  useEffect(() => {
    // Só o iOS cala no silencioso; no Android o som segue o volume de mídia (decisão do dono).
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
          // Pausar devolve o foco de áudio; tocando, `release` direto não devolve.
          p?.pause();
        } catch {
          // segue para a liberação
        }
        try {
          p?.remove();
          // `remove` só esquece o player; sem `release` o áudio nativo fica preso até o GC.
          p?.release();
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
