import { colors } from '@/assets/styles/colors';
import { fontFamily } from '@/assets/styles/fontFamily';
import CartaResultado from '@/components/revelacao/CartaResultado';
import LimiteErro from '@/components/revelacao/LimiteErro';
import {
  IMAGEM_FUNDO,
  LOTTIE_MOEDAS,
  LOTTIE_RAIOS,
  ehModoLeve,
  useSonsRevelacao,
  vibrar,
} from '@/components/revelacao/efeitos';
import { useRevelacao } from '@/components/revelacao/useRevelacao';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { somDaFase, travasDosDigitos, type ModoRevelacao, type RoteiroRevelacao } from '@/utils/revelacaoInstantanea';
import LottieView from 'lottie-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ChuvaMoedas from '@/components/revelacao/ChuvaMoedas';
import RaiosLuz from '@/components/revelacao/RaiosLuz';
import Vagalumes from '@/components/revelacao/Vagalumes';
import Animated, {
  BounceIn,
  BounceInDown,
  FadeIn,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Props = { roteiro: RoteiroRevelacao; modo: ModoRevelacao; onConcluir: () => void };

/** Revelação em cartas do resultado instantâneo (spec 2026-12-08). Sempre termina no pule. */
export default function RevelacaoInstantanea(props: Props) {
  const concluido = useRef(false);
  const { onConcluir } = props;
  const concluir = useCallback(() => {
    if (concluido.current) return;
    concluido.current = true;
    onConcluir();
  }, [onConcluir]);

  return (
    <LimiteErro onErro={concluir}>
      <Revelacao {...props} onConcluir={concluir} />
    </LimiteErro>
  );
}

function Revelacao({ roteiro, modo, onConcluir }: Props) {
  const reduzir = useReducedMotion();
  const modoEfetivo: ModoRevelacao = reduzir ? 'C' : modo;
  const animada = modoEfetivo === 'A';
  const { passo, fase, acelerar, proximoItem } = useRevelacao(roteiro, modoEfetivo);
  const [leve, setLeve] = useState(false);
  const tocar = useSonsRevelacao();

  useEffect(() => {
    let vivo = true;
    ehModoLeve()
      .then((v) => vivo && setLeve(v))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  const item = roteiro.itens[passo.item];
  const cartaAtual = item.cartas[passo.carta];

  // Som e vibração ao entrar em cada fase.
  useEffect(() => {
    if (!fase || !cartaAtual) return;
    const som = somDaFase(fase, cartaAtual);
    if (som) tocar(som);
    if (fase === 'bicho') vibrar(false);
    if (fase === 'aberta' && cartaAtual.premiada) vibrar(true);
  }, [fase, cartaAtual, tocar]);

  // Um clack por dígito, no instante em que ele trava. Acelerar, pular ou sair cancela os que faltam.
  useEffect(() => {
    if (fase !== 'rolando' || !cartaAtual?.numeroValido) return;
    const timers = travasDosDigitos(cartaAtual.posicao).map((ms) => setTimeout(() => tocar('trava'), ms));
    return () => timers.forEach(clearTimeout);
  }, [fase, cartaAtual, tocar]);

  useEffect(() => {
    if (passo.tela === 'fechamento') tocar(roteiro.ganhou ? 'vitoria' : 'neutro');
  }, [passo.tela, roteiro.ganhou, tocar]);

  // Carta premiada abrindo: a tela inteira dá um tranco.
  const tranco = useSharedValue(0);
  const premiadaAberta = animada && !leve && fase === 'aberta' && !!cartaAtual?.premiada;
  useEffect(() => {
    if (!premiadaAberta) return;
    tranco.value = withRepeat(withSequence(withTiming(-6, { duration: 40 }), withTiming(6, { duration: 40 })), 4, true);
  }, [premiadaAberta, tranco]);
  const trancoStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tranco.value }] }));

  const primeiro = cartaAtual?.posicao === 1;
  const comLuz = primeiro && animada && fase !== null && fase !== 'suspense' && fase !== 'verso';

  const conteudo =
    passo.tela === 'fechamento' ? (
      <Fechamento roteiro={roteiro} animada={animada && !leve} onVerPule={onConcluir} />
    ) : (
      <>
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>{`${item.modalidade} — ${item.palpites.join(', ')}`}</Text>
          <Text style={styles.subtitulo}>{`Item ${passo.item + 1}/${roteiro.itens.length}`}</Text>
        </View>

        {passo.tela === 'cartas' && fase ? (
          <Pressable testID="revelacao-toque" style={styles.palco} onPress={acelerar}>
            {primeiro && animada && (
              <Animated.View
                testID="revelacao-escuro"
                pointerEvents="none"
                style={styles.escuro}
                entering={leve ? undefined : FadeIn.duration(600)}
                exiting={leve ? undefined : FadeOut.duration(300)}
              />
            )}
            {comLuz && <RaiosLuz girando={!leve} />}
            {primeiro && !leve && LOTTIE_RAIOS && (fase === 'girando' || fase === 'aberta') && (
              <LottieView testID="revelacao-efeito-1" source={LOTTIE_RAIOS} autoPlay loop={false} style={styles.efeito} />
            )}
            {primeiro && animada && (
              <Animated.Text style={styles.placaPrimeiro} entering={leve ? undefined : BounceInDown.duration(700)}>
                1º PRÊMIO
              </Animated.Text>
            )}
            <Animated.View style={trancoStyle}>
              <CartaResultado
                key={`${passo.item}-${cartaAtual.posicao}`}
                carta={cartaAtual}
                destaque={item.destaque}
                fase={fase}
                animada={animada}
                leve={leve}
                pulsar={animada && !leve}
              />
            </Animated.View>
          </Pressable>
        ) : (
          <View style={styles.grade}>
            {[...item.cartas].reverse().map((c) => (
              <CartaResultado
                key={c.posicao}
                carta={c}
                destaque={item.destaque}
                fase="aberta"
                animada={false}
                leve={leve}
                pequena
                pulsar={animada && !leve}
              />
            ))}
          </View>
        )}

        {passo.tela === 'cartas' && (
          <View style={styles.faixa}>
            {item.cartas.slice(0, passo.carta).map((c) => (
              // Carta revelada pousa na faixa encolhendo.
              <Animated.View key={c.posicao} entering={animada && !leve ? ZoomIn.duration(400) : undefined}>
                <CartaResultado carta={c} destaque={item.destaque} fase="aberta" animada={false} leve={leve} pequena />
              </Animated.View>
            ))}
          </View>
        )}

        {passo.tela === 'resumo' && (
          <TouchableOpacity testID="revelacao-proximo" style={styles.botao} onPress={proximoItem}>
            <Text style={styles.botaoTexto}>
              {passo.item < roteiro.itens.length - 1
                ? `Próximo item (${passo.item + 2}/${roteiro.itens.length})`
                : 'Ver resultado'}
            </Text>
          </TouchableOpacity>
        )}
      </>
    );

  return (
    <ImageBackground source={IMAGEM_FUNDO} style={styles.fundo}>
      {animada && !leve && <Vagalumes />}
      <TouchableOpacity testID="revelacao-pular" style={styles.pular} onPress={onConcluir}>
        <Text style={styles.pularTexto}>Pular</Text>
      </TouchableOpacity>
      {conteudo}
    </ImageBackground>
  );
}

function Fechamento({ roteiro, animada, onVerPule }: { roteiro: RoteiroRevelacao; animada: boolean; onVerPule: () => void }) {
  const [valor, setValor] = useState(0);

  // O valor só sobe até o premio_total do backend (efeito visual).
  useEffect(() => {
    if (!roteiro.ganhou) return;
    const passos = 20;
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setValor(i >= passos ? roteiro.premioTotal : (roteiro.premioTotal * i) / passos);
      if (i >= passos) clearInterval(t);
    }, 1000 / passos);
    return () => clearInterval(t);
  }, [roteiro]);

  return (
    <View testID="revelacao-fechamento" style={styles.fechamento}>
      {roteiro.ganhou && animada && LOTTIE_MOEDAS && (
        <LottieView source={LOTTIE_MOEDAS} autoPlay loop={false} style={styles.efeito} />
      )}
      {roteiro.ganhou && animada && <ChuvaMoedas />}
      {roteiro.ganhou ? (
        <>
          <Animated.Text style={styles.parabens} entering={animada ? BounceIn.duration(700) : undefined}>
            Parabéns!
          </Animated.Text>
          <Text testID="revelacao-premio" style={styles.premio}>{formatarMoeda(valor)}</Text>
        </>
      ) : (
        <Text style={styles.naoFoi}>Não foi desta vez! Tente a sorte novamente!</Text>
      )}
      <TouchableOpacity testID="revelacao-ver-pule" style={styles.botao} onPress={onVerPule}>
        <Text style={styles.botaoTexto}>Ver pule</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: colors.revelacao.fundo, paddingTop: 48, alignItems: 'center' },
  pular: { position: 'absolute', top: 12, right: 16, padding: 8, zIndex: 2 },
  pularTexto: { color: colors.revelacao.ciano, fontFamily: fontFamily.bold, fontSize: 16 },
  cabecalho: { alignItems: 'center', paddingHorizontal: 16 },
  titulo: { color: colors.text.inverse, fontFamily: fontFamily.bold, fontSize: 18, textAlign: 'center' },
  subtitulo: { color: colors.revelacao.ciano, fontFamily: fontFamily.medium, fontSize: 14, marginTop: 4 },
  palco: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  escuro: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.revelacao.fundoEscuro, opacity: 0.8 },
  placaPrimeiro: {
    position: 'absolute',
    top: 24,
    zIndex: 1,
    overflow: 'hidden',
    backgroundColor: colors.revelacao.madeira,
    color: colors.revelacao.douradoClaro,
    fontFamily: fontFamily.bold,
    fontSize: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  efeito: { ...StyleSheet.absoluteFillObject },
  grade: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', gap: 8 },
  faixa: { flexDirection: 'row', gap: 6, paddingBottom: 16, minHeight: 106 },
  botao: {
    backgroundColor: colors.revelacao.dourado,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginBottom: 24,
  },
  botaoTexto: { color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold, fontSize: 16 },
  fechamento: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 16 },
  parabens: { color: colors.revelacao.douradoClaro, fontFamily: fontFamily.bold, fontSize: 36 },
  premio: { color: colors.text.inverse, fontFamily: fontFamily.bold, fontSize: 32 },
  naoFoi: { color: colors.text.inverse, fontFamily: fontFamily.bold, fontSize: 20, textAlign: 'center', paddingHorizontal: 24 },
});
