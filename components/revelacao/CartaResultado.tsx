import { fontFamily } from '@/assets/styles/fontFamily';
import { IMAGEM_BICHO, IMAGEM_MOLDURA, IMAGEM_VERSO } from '@/components/revelacao/efeitos';
import { criarEstilos } from '@/hooks/use-tema';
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
import { Image, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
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
const CASA = 36;
const BORDA_CASA = 2;
/** Passo da rolagem: a altura visível dentro da casa. */
const ALTURA_DIGITO = CASA - 2 * BORDA_CASA;

/** Uma carta do resultado: verso, giro, bicho, milhar rolando e frente aberta. */
export default function CartaResultado({ carta, destaque, fase, animada, leve, pequena = false, pulsar = false }: Props) {
  const styles = useStyles();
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
  const emCasas = !pequena && carta.numeroValido;
  const rolar = animada && fase === 'rolando' && emCasas;
  const seloPequeno = pequena && aberta && carta.premiada;
  // Moldura dourada: premiada, e sempre no 1º prêmio aberto.
  const dourada = aberta && (carta.premiada || carta.posicao === 1);

  const grupo = chegou(fase, 'bicho') && (
    <Text
      style={[styles.grupo, pequena && styles.grupoPequeno, seloPequeno && styles.grupoComSelo]}
      numberOfLines={1}
      maxFontSizeMultiplier={1.2}
    >
      {carta.grupo !== null
        ? `${pequena ? carta.grupo : String(carta.grupo).padStart(2, '0')} · ${carta.grupoDescricao ?? ''}`
        : (carta.grupoDescricao ?? '')}
    </Text>
  );

  let numero = null;
  if (!chegou(fase, 'rolando')) {
    // Lugar guardado: o bicho não salta quando as casas aparecem.
    if (emCasas) numero = <View style={styles.casas} />;
  } else if (emCasas) {
    numero = (
      <View
        style={styles.casas}
        // Rolando ainda é surpresa: o leitor de tela só recebe o número parado.
        {...(rolar
          ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' }
          : { testID: `carta-numero-${carta.posicao}`, accessible: true, accessibilityLabel: carta.numero })}
      >
        {carta.numero.split('').map((d, i) => {
          const ultima = i === carta.numero.length - 1;
          const contorno = marcado !== '' && i < antes.length;
          const corDigito = [styles.digito, contorno && styles.digitoContorno, ultima && styles.digitoUltimo];
          return (
            <View
              key={i}
              testID={`carta-casa-${carta.posicao}-${i}`}
              style={[styles.casa, contorno && styles.casaContorno, ultima && styles.casaUltima]}
            >
              {rolar ? (
                <DigitoRolante
                  digito={Number(d)}
                  trava={travasDosDigitos(carta.posicao)[i]}
                  suspense={carta.posicao === 1 && ultima}
                  estiloTexto={corDigito}
                />
              ) : (
                <Text style={corDigito} allowFontScaling={false}>
                  {d}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    );
  } else {
    numero = (
      <Text testID={`carta-numero-${carta.posicao}`} style={[styles.numero, pequena && styles.numeroPequeno]}>
        {antes}
        <Text style={styles.marcado}>{marcado}</Text>
      </Text>
    );
  }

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

        {pequena ? (
          <>
            {numero}
            {grupo}
          </>
        ) : (
          <>
            {grupo}
            {numero}
          </>
        )}

        {aberta && carta.premiada && (
          <Animated.View
            testID={`carta-premiada-${carta.posicao}`}
            style={[styles.selo, pequena && styles.seloPequeno]}
            entering={animada ? BounceIn.duration(450) : undefined}
          >
            <Text style={[styles.seloTexto, pequena && styles.seloTextoPequeno]}>Premiado</Text>
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

type DigitoRolanteProps = { digito: number; trava: number; suspense: boolean; estiloTexto: StyleProp<TextStyle> };

/** Coluna 0–9 repetida três vezes que rola e para no dígito sorteado em `trava` ms. */
function DigitoRolante({ digito, trava, suspense, estiloTexto }: DigitoRolanteProps) {
  const y = useSharedValue(0);
  useEffect(() => {
    // No suspense o dígito vai freando até o fim; os outros batem e voltam.
    const easing = suspense ? Easing.out(Easing.cubic) : Easing.out(Easing.back(1.2));
    y.value = withTiming(-(20 + digito) * ALTURA_DIGITO, { duration: trava, easing });
  }, [digito, trava, suspense, y]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={estilo}>
      {Array.from({ length: 30 }, (_, i) => (
        <Text key={i} style={estiloTexto} allowFontScaling={false}>
          {i % 10}
        </Text>
      ))}
    </Animated.View>
  );
}

// As cores da carta são iguais nos dois temas.
const useStyles = criarEstilos((cores) => ({
  carta: { width: 200, height: 280 },
  pequena: { width: 64, height: 90 },
  face: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: 'hidden',
    borderRadius: 14,
    borderWidth: 4,
    borderColor: cores.revelacao.madeira,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  verso: { backgroundColor: cores.revelacao.fundoEscuro },
  frente: { backgroundColor: cores.revelacao.pergaminho },
  premiada: { borderColor: cores.revelacao.dourado, borderWidth: 6 },
  fundoCarta: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  imagem: { width: '100%', height: '100%' },
  placa: {
    position: 'absolute',
    top: 6,
    backgroundColor: cores.revelacao.textoCarta,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  placaPequena: { top: 1 },
  placaTexto: { color: cores.branco, fontFamily: fontFamily.titulo, fontSize: 16 },
  placaTextoPequena: { fontSize: 10 },
  bicho: { height: '45%', width: '100%', alignItems: 'center', justifyContent: 'center' },
  // Margem = espaço da placa, que é absoluta.
  bichoPequeno: { height: 30, marginTop: 14 },
  bichoComSelo: { height: 24 },
  bichoTexto: { fontSize: 56, color: cores.revelacao.textoCarta, fontFamily: fontFamily.titulo },
  bichoTextoPequeno: { fontSize: 20 },
  casas: { flexDirection: 'row', gap: 4, height: CASA, marginTop: 8 },
  casa: {
    width: CASA,
    height: CASA,
    borderRadius: CASA / 2,
    borderWidth: BORDA_CASA,
    borderColor: cores.revelacao.textoCarta,
    backgroundColor: cores.revelacao.textoCarta,
    overflow: 'hidden',
  },
  casaContorno: { backgroundColor: 'transparent' },
  casaUltima: { backgroundColor: cores.destaque, borderColor: cores.destaque },
  digito: {
    height: ALTURA_DIGITO,
    lineHeight: ALTURA_DIGITO,
    fontSize: 16,
    textAlign: 'center',
    includeFontPadding: false,
    color: cores.branco,
    fontFamily: fontFamily.titulo,
  },
  digitoContorno: { color: cores.revelacao.textoCarta },
  digitoUltimo: { color: cores.destaqueTexto },
  // Carta pequena e número fora do formato. Sem opacity: Text aninhado dentro de outro com opacity<1 não "reacende" no RN (a
  // opacidade do pai se acumula). A parte não apostada fica num tom mais apagado; a marcada, no tom cheio da carta.
  numero: { fontSize: 36, color: cores.revelacao.textoApagado, fontFamily: fontFamily.titulo },
  numeroPequeno: { fontSize: 14 },
  marcado: { color: cores.revelacao.textoCarta, fontFamily: fontFamily.titulo },
  grupo: { color: cores.revelacao.textoCarta, fontFamily: fontFamily.titulo, fontSize: 18, lineHeight: 24 },
  grupoPequeno: { fontFamily: fontFamily.medio, fontSize: 9, lineHeight: 12 },
  // Rodapé do selo, que é absoluto.
  grupoComSelo: { marginBottom: 10 },
  selo: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: cores.revelacao.textoCarta,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 3,
  },
  seloTexto: { color: cores.branco, fontFamily: fontFamily.forte, fontSize: 14, lineHeight: 20 },
  seloPequeno: { bottom: 2, paddingHorizontal: 3, paddingVertical: 0 },
  seloTextoPequeno: { fontSize: 6, lineHeight: 8 },
  premiadaPequena: { borderWidth: 3 },
}));
