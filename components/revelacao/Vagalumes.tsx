import { criarEstilos } from '@/hooks/use-tema';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

/** Posições fixas (percentual da tela): nada de sorteio no app, nem para enfeite. */
const PONTOS = [
  { x: 8, y: 18, ms: 2600 },
  { x: 22, y: 62, ms: 3400 },
  { x: 35, y: 30, ms: 2900 },
  { x: 48, y: 78, ms: 3800 },
  { x: 60, y: 14, ms: 3100 },
  { x: 72, y: 55, ms: 2700 },
  { x: 85, y: 34, ms: 3600 },
  { x: 92, y: 72, ms: 3000 },
  { x: 15, y: 88, ms: 3300 },
  { x: 66, y: 90, ms: 2800 },
] as const;

/** Vagalumes da selva noturna: pontos que piscam e sobem devagar. Só fora do modo leve. */
export default function Vagalumes() {
  return (
    <View testID="revelacao-vagalumes" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {PONTOS.map((p, i) => (
        <Vagalume key={i} x={p.x} y={p.y} ms={p.ms} atraso={i * 230} />
      ))}
    </View>
  );
}

function Vagalume({ x, y, ms, atraso }: { x: number; y: number; ms: number; atraso: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(atraso, withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [atraso, ms, t]);
  const styles = useStyles();
  const estilo = useAnimatedStyle(() => ({
    opacity: 0.15 + t.value * 0.75,
    transform: [{ translateY: -18 * t.value }, { scale: 0.6 + t.value * 0.6 }],
  }));
  return <Animated.View style={[styles.ponto, { left: `${x}%`, top: `${y}%` }, estilo]} />;
}

const useStyles = criarEstilos((cores) => ({
  ponto: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: cores.revelacao.douradoClaro,
  },
}));
