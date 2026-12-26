import { colors } from '@/assets/styles/colors';
import { fontFamily } from '@/assets/styles/fontFamily';
import { IMAGEM_BICHO, IMAGEM_MOLDURA, IMAGEM_VERSO } from '@/components/revelacao/efeitos';
import {
  fasesDaCarta,
  partesDoNumero,
  travasDosDigitos,
  voltasDaCarta,
  type CartaRevelacao,
  type Destaque,
  type FaseCarta,
} from '@/utils/revelacaoInstantanea';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  BounceIn,
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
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
  /** Premiada pulsando (grade e carta aberta). Desligado no modo C e na maquineta. */
  pulsar?: boolean;
};

const ORDEM: FaseCarta[] = ['suspense', 'verso', 'girando', 'bicho', 'rolando', 'aberta'];
const chegou = (fase: FaseCarta, alvo: FaseCarta) => ORDEM.indexOf(fase) >= ORDEM.indexOf(alvo);
const ALTURA_DIGITO = 44;

/** Uma carta do resultado: verso, giro, bicho, milhar rolando e frente aberta. */
export default function CartaResultado({ carta, destaque, fase, animada, leve, pequena = false, pulsar = false }: Props) {
  const voltas = voltasDaCarta(carta.posicao);
  const giroFinal = voltas * 360 + 180;
  const rot = useSharedValue(animada ? 0 : giroFinal);
  const tremor = useSharedValue(0);
  // Entrada: a carta cai de cima e quica no centro.
  const queda = useSharedValue(animada ? -520 : 0);
  const escala = useSharedValue(1);
  const msGiro = fasesDaCarta(carta.posicao).find((f) => f.fase === 'girando')?.ms ?? 0;
  const aberta = fase === 'aberta';
  const destacada = aberta && carta.premiada;

  useEffect(() => {
    if (animada) queda.value = withSpring(0, { damping: 13, stiffness: 150 });
  }, [animada, queda]);

  useEffect(() => {
    if (destacada && pulsar) {
      escala.value = withRepeat(withSequence(withTiming(1.06, { duration: 450 }), withTiming(1, { duration: 450 })), -1, false);
    } else if (animada && !leve && fase === 'suspense') {
      // 1º prêmio: a carta cresce enquanto o tambor rufa.
      escala.value = withTiming(1.08, { duration: 800 });
    } else {
      escala.value = withTiming(1, { duration: 150 });
    }
  }, [destacada, pulsar, animada, leve, fase, escala]);

  const cartaStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: queda.value }, { scale: escala.value }],
  }));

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

  const [imagemFalhou, setImagemFalhou] = useState(false);
  const imagem = carta.grupo !== null && !imagemFalhou ? IMAGEM_BICHO[carta.grupo] : undefined;
  const { antes, marcado } = partesDoNumero(carta.numero, destaque);
  const rolar = animada && fase === 'rolando' && carta.numeroValido;
  const seloPequeno = pequena && aberta && carta.premiada;
  // Moldura dourada: premiada, e sempre no 1º prêmio aberto.
  const dourada = aberta && (carta.premiada || carta.posicao === 1);

  return (
    <Animated.View testID={`carta-${carta.posicao}`} style={[styles.carta, pequena && styles.pequena, cartaStyle]}>
      <Animated.View style={[styles.face, styles.verso, versoStyle]}>
        <Image source={IMAGEM_VERSO} style={styles.fundoCarta} />
      </Animated.View>

      <Animated.View
        testID={`carta-frente-${carta.posicao}`}
        style={[styles.face, styles.frente, dourada && styles.premiada, pequena && dourada && styles.premiadaPequena, frenteStyle]}
      >
        <Image source={IMAGEM_MOLDURA} style={styles.fundoCarta} />
        <View style={[styles.placa, pequena && styles.placaPequena]}>
          <Text style={[styles.placaTexto, pequena && styles.placaTextoPequena]}>{carta.posicao}º</Text>
        </View>

        {chegou(fase, 'bicho') && (
          <Animated.View
            testID={`carta-bicho-${carta.posicao}`}
            style={[styles.bicho, pequena && styles.bichoPequeno, seloPequeno && styles.bichoComSelo]}
            entering={animada ? ZoomIn.duration(300) : undefined}
          >
            {imagem ? (
              <Image
                testID={`carta-bicho-imagem-${carta.posicao}`}
                source={imagem}
                style={styles.imagem}
                resizeMode="contain"
                onError={() => setImagemFalhou(true)}
              />
            ) : (
              <Text
                testID={`carta-bicho-texto-${carta.posicao}`}
                style={[styles.bichoTexto, pequena && styles.bichoTextoPequeno]}
              >
                {carta.grupo ?? '—'}
              </Text>
            )}
          </Animated.View>
        )}

        {chegou(fase, 'rolando') &&
          (rolar ? (
            <View style={styles.digitos}>
              {carta.numero.split('').map((d, i) => (
                <DigitoRolante
                  key={i}
                  digito={Number(d)}
                  trava={travasDosDigitos(carta.posicao)[i]}
                  suspense={carta.posicao === 1 && i === carta.numero.length - 1}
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
          <Text style={[styles.grupo, pequena && styles.grupoPequeno, seloPequeno && styles.grupoComSelo]} numberOfLines={1}>
            {carta.grupo !== null ? `${carta.grupo} · ${carta.grupoDescricao ?? ''}` : (carta.grupoDescricao ?? '')}
          </Text>
        )}

        {aberta && carta.premiada && (
          <Animated.View
            testID={`carta-premiada-${carta.posicao}`}
            style={[styles.selo, pequena && styles.seloPequeno]}
            entering={animada ? BounceIn.duration(450) : undefined}
          >
            <Text style={[styles.seloTexto, pequena && styles.seloTextoPequeno]}>PREMIADO</Text>
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** Coluna 0–9 repetida três vezes que rola e para no dígito sorteado em `trava` ms. */
function DigitoRolante({ digito, trava, suspense }: { digito: number; trava: number; suspense: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    // No suspense o dígito vai freando até o fim; os outros batem e voltam.
    const easing = suspense ? Easing.out(Easing.cubic) : Easing.out(Easing.back(1.2));
    y.value = withTiming(-(20 + digito) * ALTURA_DIGITO, { duration: trava, easing });
  }, [digito, trava, suspense, y]);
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
  frente: { backgroundColor: colors.revelacao.pergaminho },
  premiada: { borderColor: colors.revelacao.dourado, borderWidth: 6 },
  fundoCarta: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  imagem: { width: '100%', height: '100%' },
  placa: {
    position: 'absolute',
    top: 6,
    backgroundColor: colors.revelacao.madeira,
    borderRadius: 6,
    paddingHorizontal: 10,
  },
  placaPequena: { top: 1 },
  placaTexto: { color: colors.revelacao.ciano, fontFamily: fontFamily.bold, fontSize: 16 },
  placaTextoPequena: { fontSize: 10 },
  bicho: { height: '45%', width: '100%', alignItems: 'center', justifyContent: 'center' },
  // Margem = espaço da placa, que é absoluta.
  bichoPequeno: { height: 30, marginTop: 14 },
  bichoComSelo: { height: 24 },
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
  grupoPequeno: { marginTop: 0, fontSize: 9 },
  // Rodapé do selo, que é absoluto.
  grupoComSelo: { marginBottom: 10 },
  selo: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: colors.revelacao.dourado,
    borderRadius: 4,
    paddingHorizontal: 8,
  },
  seloTexto: { color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold, fontSize: 12 },
  seloPequeno: { bottom: 2, paddingHorizontal: 3 },
  seloTextoPequeno: { fontSize: 6 },
  premiadaPequena: { borderWidth: 3 },
});
