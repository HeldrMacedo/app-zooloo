import { IMAGEM_RAIOS } from '@/components/revelacao/efeitos';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/** Maior que a tela de propósito: a luz some antes da borda da imagem. */
const TAMANHO = 620;

type Props = {
  /** false = brilho parado (maquineta POS). */
  girando: boolean;
};

/** Explosão de luz dourada atrás da carta do 1º prêmio. */
export default function RaiosLuz({ girando }: Props) {
  const giro = useSharedValue(0);
  const pulso = useSharedValue(0);

  useEffect(() => {
    if (!girando) return;
    giro.value = withRepeat(withTiming(360, { duration: 24000, easing: Easing.linear }), -1, false);
    pulso.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [girando, giro, pulso]);

  const estilo = useAnimatedStyle(() => ({
    opacity: 0.75 + pulso.value * 0.25,
    transform: [{ rotate: `${giro.value}deg` }, { scale: 1 + pulso.value * 0.08 }],
  }));

  return (
    <Animated.Image
      testID={girando ? 'revelacao-raios' : 'revelacao-brilho'}
      source={IMAGEM_RAIOS}
      style={[styles.raios, estilo]}
    />
  );
}

const styles = StyleSheet.create({
  raios: { position: 'absolute', width: TAMANHO, height: TAMANHO },
});
