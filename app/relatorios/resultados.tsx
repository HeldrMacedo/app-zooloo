import { tipografia } from '@/assets/styles/tipografia';
import { CupomResultados } from '@/components/relatorio/CupomResultados';
import { IMAGEM_BICHO } from '@/components/revelacao/efeitos';
import { Botao } from '@/components/ui/botao';
import { Casas } from '@/components/ui/casas';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Opcao } from '@/components/ui/opcao';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { ApostaService } from '@/services/apostaService';
import { PrinterService } from '@/services/PrinterService';
import { ResultadoService } from '@/services/resultadoService';
import type { JogoDisponivel } from '@/types/aposta';
import type { NumeroSorteado, ResultadosResponse } from '@/types/resultado';
import { formatarDataBR } from '@/utils/datasSorteio';
import { ehJogoInstantaneo } from '@/utils/jogoInstantaneo';
import { gerarLinhasResultados, linhaPremio, rotuloExtracao, somarDias } from '@/utils/resultadoHelpers';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Primeiro prêmio com o bicho do grupo; sem grupo ou sem imagem, a mesma linha dos demais. */
function PrimeiroPremio({ premio }: { premio: NumeroSorteado }) {
  const styles = useStyles();
  const [imagemFalhou, setImagemFalhou] = useState(false);
  const imagem = premio.grupo !== null && !imagemFalhou ? IMAGEM_BICHO[premio.grupo] : undefined;
  if (!imagem) return <Text style={[styles.premio, styles.primeiro]}>{linhaPremio(premio)}</Text>;
  return (
    <View style={styles.destaque}>
      <View style={styles.circulo}>
        <Image
          source={imagem}
          style={styles.bicho}
          resizeMode="contain"
          // O dia pode ter um sorteio instantâneo por aposta: decodifica no tamanho da tela, não em 512 px.
          resizeMethod="resize"
          onError={() => setImagemFalhou(true)}
          testID={`bicho-${premio.grupo}`}
        />
      </View>
      <View style={styles.destaqueInfo}>
        <Text style={styles.rotuloPremio}>1º prêmio</Text>
        <Casas valores={premio.numero.split('')} tamanho={40} rotulo={premio.numero} />
        <Text style={styles.grupo}>
          {`${String(premio.grupo).padStart(2, '0')} · ${(premio.grupo_descricao || '').toUpperCase()}`}
        </Text>
      </View>
    </View>
  );
}

/**
 * Resultados por jogo e por dia. Abre no Jogo do Bicho, em "hoje" do servidor e anda dia a dia até
 * `data_minima`. Imprime na térmica ou compartilha a imagem do cupom (nunca texto), que fica fora da tela.
 */
export default function ResultadosScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  // null = hoje no servidor; o backend devolve a data resolvida.
  const [data, setData] = useState<string | null>(null);
  const [jogos, setJogos] = useState<JogoDisponivel[]>([]);
  const [filtroBanca, setFiltroBanca] = useState(1);
  const [resposta, setResposta] = useState<ResultadosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cupomRef = useRef<View>(null);
  // Descarta respostas de um dia já superado.
  const requisicao = useRef(0);
  // Trava síncrona: dois toques antes do re-render não imprimem duas vezes.
  const ocupadoRef = useRef(false);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setLoading(true);
    setError(null);
    try {
      const r = await ResultadoService.consultar(data ?? undefined, filtroBanca);
      if (id === requisicao.current) setResposta(r);
    } catch (e) {
      if (id === requisicao.current) {
        setResposta(null);
        setError(e instanceof Error ? e.message : 'Erro ao consultar os resultados.');
      }
    } finally {
      if (id === requisicao.current) setLoading(false);
    }
  }, [data, filtroBanca]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Sem a lista, a tela continua no Jogo do Bicho. O instantâneo não tem consulta própria: o
  // backend devolve os sorteios dele junto com o Jogo do Bicho.
  useEffect(() => {
    let ativo = true;
    ApostaService.listarJogos()
      .then((lista) => {
        if (!ativo) return;
        const visiveis = lista.filter((j) => !ehJogoInstantaneo(j.filtro_banca));
        setJogos(visiveis);
        // Jogo do Bicho desligado na banca: abre no primeiro jogo ligado.
        if (visiveis.length > 0 && !visiveis.some((j) => j.filtro_banca === 1)) {
          setFiltroBanca(visiveis[0].filtro_banca);
        }
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, []);

  const nomeJogo = filtroBanca === 1 ? undefined : jogos.find((j) => j.filtro_banca === filtroBanca)?.nome;

  const comTrava = async (acao: () => Promise<void>) => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setOcupado(true);
    try {
      await acao();
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  };

  const imprimir = () =>
    comTrava(async () => {
      if (!resposta) return;
      const colunas = await PrinterService.colunasDoBackend();
      const r = await PrinterService.imprimir(gerarLinhasResultados(resposta, nomeJogo, colunas));
      if (!r.ok) Alert.alert('Impressão', r.mensagem);
    });

  // Sai do aparelho só como imagem do cupom, como a pule.
  const compartilhar = () =>
    comTrava(async () => {
      let uri: string;
      try {
        uri = await captureRef(cupomRef, { format: 'png', quality: 1, result: 'tmpfile' });
      } catch {
        Alert.alert('Erro', 'Não foi possível gerar a imagem dos resultados.');
        return;
      }
      try {
        if (!(await Sharing.isAvailableAsync())) {
          Alert.alert('Erro', 'Compartilhamento não disponível neste aparelho.');
          return;
        }
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Resultados Zooloo' });
      } catch {
        Alert.alert('Erro', 'Não foi possível compartilhar os resultados.');
      }
    });

  const diaAtual = resposta?.data;
  const podeVoltar = !!resposta && !loading && resposta.data > resposta.data_minima;
  const podeAvancar = !!resposta && !loading && resposta.data < resposta.hoje;

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      {jogos.length > 0 ? (
        <View style={styles.chips}>
          {jogos.map((j) => (
            <Opcao
              key={j.filtro_banca}
              titulo={j.nome}
              selecionada={j.filtro_banca === filtroBanca}
              onPress={() => setFiltroBanca(j.filtro_banca)}
            />
          ))}
        </View>
      ) : null}
      <View style={styles.navegacao}>
        <TouchableOpacity
          style={[styles.seta, !podeVoltar && styles.desabilitado]}
          onPress={() => diaAtual && setData(somarDias(diaAtual, -1))}
          disabled={!podeVoltar}
          accessibilityRole="button"
          accessibilityLabel="Dia anterior"
          accessibilityState={{ disabled: !podeVoltar }}
        >
          <Ionicons name="chevron-back" size={24} color={cores.texto} />
        </TouchableOpacity>
        <View style={styles.dia}>
          <Text style={styles.diaTexto}>{diaAtual ? formatarDataBR(diaAtual) : '—'}</Text>
          {resposta && diaAtual === resposta.hoje ? <Text style={styles.diaRotulo}>Hoje</Text> : null}
        </View>
        <TouchableOpacity
          style={[styles.seta, !podeAvancar && styles.desabilitado]}
          onPress={() => diaAtual && setData(somarDias(diaAtual, 1))}
          disabled={!podeAvancar}
          accessibilityRole="button"
          accessibilityLabel="Próximo dia"
          accessibilityState={{ disabled: !podeAvancar }}
        >
          <Ionicons name="chevron-forward" size={24} color={cores.texto} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={cores.texto} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <ErroComRepetir mensagem={error} onRepetir={carregar} />
        </View>
      ) : resposta && resposta.resultados.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="calendar" size={40} color={cores.textoApoio} />
          <Text style={styles.errorText}>Nenhum resultado lançado neste dia.</Text>
        </View>
      ) : resposta ? (
        <>
          <ScrollView contentContainerStyle={styles.corpo}>
            {resposta.resultados.map((s) => (
              <View key={s.sorteio_id} style={styles.sorteio}>
                <Text style={styles.extracao}>{rotuloExtracao(s)}</Text>
                {s.numeros.map((n) =>
                  n.posicao === 1 ? (
                    <PrimeiroPremio key={n.posicao} premio={n} />
                  ) : (
                    <Text key={n.posicao} style={styles.premio}>
                      {linhaPremio(n)}
                    </Text>
                  ),
                )}
              </View>
            ))}
            <View style={styles.foraDaTela} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <CupomResultados ref={cupomRef} resposta={resposta} nomeJogo={nomeJogo} />
            </View>
          </ScrollView>
          <View style={styles.acoes}>
            <View style={styles.acao}>
              <Botao
                titulo="Imprimir"
                onPress={imprimir}
                disabled={ocupado}
                icone={<Icone nome="imprimir" tamanho={22} cor={ocupado ? cores.botaoDesativadoTexto : cores.botaoTexto} />}
              />
            </View>
            <View style={styles.acao}>
              <Botao
                variante="suave"
                titulo="Compartilhar"
                onPress={compartilhar}
                disabled={ocupado}
                icone={<Icone nome="compartilhar" tamanho={22} cor={ocupado ? cores.botaoDesativadoTexto : cores.abaAtivaTexto} />}
              />
            </View>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  content: { padding: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  navegacao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  seta: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: cores.superficieApoio,
  },
  desabilitado: { opacity: 0.4 },
  dia: { alignItems: 'center' },
  diaTexto: { ...tipografia.secao, color: cores.texto },
  diaRotulo: { ...tipografia.apoio, color: cores.textoApoio },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorText: { ...tipografia.texto, color: cores.texto, textAlign: 'center' },
  corpo: { paddingBottom: 16, gap: 12 },
  sorteio: {
    padding: 16,
    gap: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
  },
  extracao: { ...tipografia.rotulo, color: cores.texto },
  destaque: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  circulo: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.circuloBicho,
  },
  bicho: { width: 68, height: 68 },
  destaqueInfo: { flex: 1, gap: 4 },
  rotuloPremio: { ...tipografia.apoio, color: cores.textoApoio },
  grupo: { ...tipografia.rotulo, color: cores.texto },
  premio: { ...tipografia.texto, fontVariant: ['tabular-nums'], color: cores.texto },
  primeiro: { ...tipografia.rotulo, fontSize: 16, lineHeight: 24 },
  // Montado ao lado da tela, com a largura dela: `captureRef` precisa do desenho pronto.
  foraDaTela: { position: 'absolute', top: 0, left: '200%', width: '100%', alignItems: 'center' },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 8 },
  acao: { flexGrow: 1 },
}));
