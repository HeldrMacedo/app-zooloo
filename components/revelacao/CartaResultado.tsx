import { colors } from '@/assets/styles/colors';
import { fontFamily } from '@/assets/styles/fontFamily';
import { IMAGEM_BICHO, IMAGEM_VERSO } from '@/components/revelacao/efeitos';
import {
  duracaoRolagem,
  fasesDaCarta,
  partesDoNumero,
  voltasDaCarta,
  type CartaRevelacao,
  type Destaque,
  type FaseCarta,
} from '@/utils/revelacaoInstantanea';
import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  carta: CartaRevelacao;
  destaque: Destaque;
  fase: FaseCarta;
  /** false = modo C, reduzir animações ou carta já pousada na faixa. */
  animada: boolean;
  /** Maquineta POS: sem tremor nem brilho animado. */
  leve: boolean;
  pequena?: boolean;
};

const ORDEM: FaseCarta[] = ['suspense', 'verso', 'girando', 'bicho', 'rolando', 'aberta'];
const chegou = (fase: FaseCarta, alvo: FaseCarta) => ORDEM.indexOf(fase) >= ORDEM.indexOf(alvo);
const ALTURA_DIGITO = 44;

/** Uma carta do resultado: verso, giro, bicho, milhar rolando e frente aberta. */
export default function CartaResultado({ carta, destaque, fase, animada, leve, pequena = false }: Props) {
  const voltas = voltasDaCarta(carta.posicao);
  const giroFinal = voltas * 360 + 180;
  const rot = useSharedValue(animada ? 0 : giroFinal);
  const tremor = useSharedValue(0);
  const msGiro = fasesDaCarta(carta.posicao).find((f) => f.fase === 'girando')?.ms ?? 0;

  useEffect(() => {
    if (!animada) {
      rot.value = giroFinal;
      return;
    }
    if (fase === 'girando') {
      rot.value = withTiming(giroFinal, { duration: msGiro, easing: Easing.out(Easing.cubic) });
    } else if (chegou(fase, 'bicho')) {
      rot.value = giroFinal;
    } else {
      rot.value = 0;
    }
    if (fase === 'suspense' && !leve) {
      tremor.value = withRepeat(withSequence(withTiming(-3, { duration: 50 }), withTiming(3, { duration: 50 })), 8, true);
    } else {
      tremor.value = 0;
    }
  }, [fase, animada, leve, giroFinal, msGiro, rot, tremor]);

  const versoStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { translateX: tremor.value }, { rotateY: `${rot.value}deg` }],
  }));
  const frenteStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${rot.value + 180}deg` }],
  }));

  const aberta = fase === 'aberta';
  const imagem = carta.grupo !== null ? IMAGEM_BICHO[carta.grupo] : undefined;
  const { antes, marcado } = partesDoNumero(carta.numero, destaque);
  const rolar = animada && fase === 'rolando' && carta.numeroValido;

  return (
    <View testID={`carta-${carta.posicao}`} style={[styles.carta, pequena && styles.pequena]}>
      <Animated.View style={[styles.face, styles.verso, versoStyle]}>
        {IMAGEM_VERSO ? <Image source={IMAGEM_VERSO} style={styles.imagem} /> : <Text style={styles.interrogacao}>?</Text>}
      </Animated.View>

      <Animated.View
        style={[styles.face, styles.frente, aberta && carta.premiada && styles.premiada, frenteStyle]}
      >
        <View style={styles.placa}>
          <Text style={[styles.placaTexto, pequena && styles.placaTextoPequena]}>{carta.posicao}º</Text>
        </View>

        {chegou(fase, 'bicho') && (
          <View style={styles.bicho}>
            {imagem ? (
              <Image source={imagem} style={styles.imagem} resizeMode="contain" />
            ) : (
              <Text
                testID={`carta-bicho-texto-${carta.posicao}`}
                style={[styles.bichoTexto, pequena && styles.bichoTextoPequeno]}
              >
                {carta.grupo ?? '—'}
              </Text>
            )}
          </View>
        )}

        {chegou(fase, 'rolando') &&
          (rolar ? (
            <View style={styles.digitos}>
              {carta.numero.split('').map((d, i) => (
                <DigitoRolante
                  key={i}
                  digito={Number(d)}
                  atraso={i * (carta.posicao === 1 ? 250 : 120)}
                  posicao={carta.posicao}
                />
              ))}
            </View>
          ) : (
            <Text testID={`carta-numero-${carta.posicao}`} style={[styles.numero, pequena && styles.numeroPequeno]}>
              {antes}
              <Text style={styles.marcado}>{marcado}</Text>
            </Text>
          ))}

        {chegou(fase, 'bicho') && (
          <Text style={[styles.grupo, pequena && styles.grupoPequeno]} numberOfLines={1}>
            {carta.grupo !== null ? `${carta.grupo} · ${carta.grupoDescricao ?? ''}` : (carta.grupoDescricao ?? '')}
          </Text>
        )}

        {aberta && carta.premiada && (
          <View testID={`carta-premiada-${carta.posicao}`} style={styles.selo}>
            <Text style={styles.seloTexto}>PREMIADO</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** Coluna 0–9 repetida três vezes que rola até o dígito sorteado. */
function DigitoRolante({ digito, atraso, posicao }: { digito: number; atraso: number; posicao: number }) {
  const y = useSharedValue(0);
  const duracao = duracaoRolagem(posicao, atraso);
  useEffect(() => {
    y.value = withDelay(
      atraso,
      withTiming(-(20 + digito) * ALTURA_DIGITO, { duration: duracao, easing: Easing.out(Easing.back(1.2)) }),
    );
  }, [digito, atraso, duracao, y]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={styles.janelaDigito}>
      <Animated.View style={estilo}>
        {Array.from({ length: 30 }, (_, i) => (
          <Text key={i} style={styles.digito}>
            {i % 10}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  carta: { width: 200, height: 280 },
  pequena: { width: 64, height: 90 },
  face: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: 'hidden',
    borderRadius: 14,
    borderWidth: 4,
    borderColor: colors.revelacao.madeira,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  verso: { backgroundColor: colors.revelacao.fundoEscuro },
  frente: { backgroundColor: colors.revelacao.pergaminho, paddingVertical: 8 },
  premiada: { borderColor: colors.revelacao.dourado, borderWidth: 6 },
  interrogacao: { fontSize: 72, color: colors.revelacao.ciano, fontFamily: fontFamily.bold },
  imagem: { width: '80%', height: '45%' },
  placa: {
    position: 'absolute',
    top: 6,
    backgroundColor: colors.revelacao.madeira,
    borderRadius: 6,
    paddingHorizontal: 10,
  },
  placaTexto: { color: colors.revelacao.ciano, fontFamily: fontFamily.bold, fontSize: 16 },
  placaTextoPequena: { fontSize: 10 },
  bicho: { height: '45%', width: '100%', alignItems: 'center', justifyContent: 'center' },
  bichoTexto: { fontSize: 56, color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold },
  bichoTextoPequeno: { fontSize: 20 },
  digitos: { flexDirection: 'row' },
  janelaDigito: { height: ALTURA_DIGITO, overflow: 'hidden' },
  digito: {
    height: ALTURA_DIGITO,
    fontSize: 36,
    lineHeight: ALTURA_DIGITO,
    color: colors.revelacao.textoCarta,
    fontFamily: fontFamily.bold,
  },
  // Sem opacity: Text aninhado dentro de outro com opacity<1 não "reacende" no RN (a opacidade
  // do pai se acumula). A parte não apostada fica num cinza mais apagado; a marcada, no tom
  // cheio da carta.
  numero: { fontSize: 36, color: colors.gray[500], fontFamily: fontFamily.bold },
  numeroPequeno: { fontSize: 14 },
  marcado: { color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold },
  grupo: { marginTop: 4, color: colors.revelacao.textoCarta, fontFamily: fontFamily.medium, fontSize: 14 },
  grupoPequeno: { fontSize: 9 },
  selo: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: colors.revelacao.dourado,
    borderRadius: 4,
    paddingHorizontal: 8,
  },
  seloTexto: { color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold, fontSize: 12 },
});
