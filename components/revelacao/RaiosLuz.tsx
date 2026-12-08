import { colors } from '@/assets/styles/colors';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

const RAIOS = 12;
const TAMANHO = 420;

type Props = {
  /** false = brilho parado (maquineta POS). */
  girando: boolean;
};

/** Leque de luz dourada atrás da carta do 1º prêmio. */
export default function RaiosLuz({ girando }: Props) {
  const giro = useSharedValue(0);
  const pulso = useSharedValue(0);

  useEffect(() => {
    if (!girando) return;
    giro.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1, false);
    pulso.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [girando, giro, pulso]);

  const estilo = useAnimatedStyle(() => ({
    opacity: 0.35 + pulso.value * 0.25,
    transform: [{ rotate: `${giro.value}deg` }, { scale: 1 + pulso.value * 0.08 }],
  }));

  return (
    <Animated.View
      testID={girando ? 'revelacao-raios' : 'revelacao-brilho'}
      pointerEvents="none"
      style={[styles.leque, estilo]}
    >
      {Array.from({ length: RAIOS }, (_, i) => (
        <View key={i} style={[styles.raio, { transform: [{ rotate: `${(i * 360) / RAIOS}deg` }] }]} />
      ))}
      <View style={styles.nucleo} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  leque: { position: 'absolute', width: TAMANHO, height: TAMANHO, alignItems: 'center', justifyContent: 'center' },
  raio: {
    position: 'absolute',
    width: 18,
    height: TAMANHO,
    borderRadius: 9,
    backgroundColor: colors.revelacao.dourado,
    opacity: 0.45,
  },
  nucleo: {
    width: TAMANHO * 0.62,
    height: TAMANHO * 0.62,
    borderRadius: TAMANHO * 0.31,
    backgroundColor: colors.revelacao.douradoClaro,
    opacity: 0.35,
  },
});
