import { colors } from '@/assets/styles/colors';
import { fontFamily } from '@/assets/styles/fontFamily';
import { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

const MOEDAS = 24;
const TAMANHO = 30;

/** Moedas de ouro caindo na comemoração. Enfeite: o valor do prêmio vem do backend. */
export default function ChuvaMoedas() {
  const { width, height } = useWindowDimensions();
  return (
    <View testID="revelacao-moedas" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: MOEDAS }, (_, i) => (
        <Moeda
          key={i}
          // Espalha sem sorteio: passo primo em relação à quantidade dá colunas e ritmos desencontrados.
          x={(((i * 7) % MOEDAS) / MOEDAS) * (width - TAMANHO)}
          atraso={((i * 5) % MOEDAS) * 90}
          ms={1500 + ((i * 11) % 7) * 130}
          altura={height}
        />
      ))}
    </View>
  );
}

function Moeda({ x, atraso, ms, altura }: { x: number; atraso: number; ms: number; altura: number }) {
  const queda = useSharedValue(0);
  const giro = useSharedValue(0);
  useEffect(() => {
    queda.value = withDelay(atraso, withRepeat(withTiming(1, { duration: ms, easing: Easing.in(Easing.quad) }), 3, false));
    giro.value = withDelay(atraso, withRepeat(withTiming(360, { duration: 600, easing: Easing.linear }), -1, false));
  }, [atraso, ms, queda, giro]);
  const estilo = useAnimatedStyle(() => ({
    opacity: queda.value >= 1 ? 0 : 1,
    transform: [{ translateY: -TAMANHO + queda.value * (altura + TAMANHO) }, { rotateY: `${giro.value}deg` }],
  }));
  return (
    <Animated.View style={[styles.moeda, { left: x }, estilo]}>
      <Text style={styles.cifrao}>$</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  moeda: {
    position: 'absolute',
    top: 0,
    width: TAMANHO,
    height: TAMANHO,
    borderRadius: TAMANHO / 2,
    borderWidth: 3,
    borderColor: colors.revelacao.douradoClaro,
    backgroundColor: colors.revelacao.dourado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cifrao: { color: colors.revelacao.madeira, fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 20 },
});
