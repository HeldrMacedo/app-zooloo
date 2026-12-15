import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { ApostaService } from '@/services/apostaService';
import { PrinterService } from '@/services/PrinterService';
import { ResultadoService } from '@/services/resultadoService';
import type { JogoDisponivel } from '@/types/aposta';
import type { ResultadosResponse } from '@/types/resultado';
import { formatarDataBR } from '@/utils/datasSorteio';
import { ehJogoInstantaneo } from '@/utils/jogoInstantaneo';
import { gerarLinhasResultados, linhaPremio, rotuloExtracao, somarDias } from '@/utils/resultadoHelpers';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';

const mono = Platform.OS === 'ios' ? 'Courier' : 'monospace';

/**
 * Resultados por jogo e por dia. Abre no Jogo do Bicho, em "hoje" do servidor e anda dia a dia até
 * `data_minima`. Imprime na térmica ou compartilha a imagem do cupom (nunca texto).
 */
export default function ResultadosScreen() {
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
          {jogos.map((j) => {
            const ativo = j.filtro_banca === filtroBanca;
            return (
              <TouchableOpacity
                key={j.filtro_banca}
                style={[styles.chip, ativo && styles.chipAtivo]}
                onPress={() => setFiltroBanca(j.filtro_banca)}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
              >
                <Text style={[styles.chipText, ativo && styles.chipTextAtivo]}>{j.nome}</Text>
              </TouchableOpacity>
            );
          })}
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
          <Ionicons name="chevron-back" size={24} color={colors.blue[600]} />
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
          <Ionicons name="chevron-forward" size={24} color={colors.blue[600]} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.red[500]} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retry} onPress={carregar} activeOpacity={0.8} accessibilityRole="button">
            <Text style={styles.retryText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : resposta && resposta.resultados.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="calendar-outline" size={40} color={colors.gray[400]} />
          <Text style={styles.errorText}>Nenhum resultado lançado neste dia.</Text>
        </View>
      ) : resposta ? (
        <>
          <ScrollView contentContainerStyle={styles.corpo}>
            {/* collapsable={false}: no Android a View precisa existir nativamente para virar imagem. */}
            <View ref={cupomRef} collapsable={false} testID="resultados-cupom" style={styles.cupom}>
              <Text style={[styles.mono, styles.titulo]}>ZOOLOO - RESULTADOS</Text>
              {nomeJogo ? <Text style={[styles.mono, styles.titulo]}>{nomeJogo.toUpperCase()}</Text> : null}
              <Text style={[styles.mono, styles.subtitulo]}>{formatarDataBR(resposta.data)}</Text>
              {resposta.resultados.map((s) => (
                <View key={s.sorteio_id} style={styles.sorteio}>
                  <Text style={[styles.mono, styles.extracao]}>{rotuloExtracao(s)}</Text>
                  {s.numeros.map((n) => (
                    <Text key={n.posicao} style={[styles.mono, n.posicao === 1 && styles.primeiro]}>
                      {linhaPremio(n)}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={styles.acoes}>
            <TouchableOpacity
              style={[styles.botao, ocupado && styles.desabilitado]}
              onPress={imprimir}
              disabled={ocupado}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ disabled: ocupado, busy: ocupado }}
            >
              <Ionicons name="print-outline" size={20} color={colors.white} />
              <Text style={styles.botaoTexto}>Imprimir</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.botao, styles.botaoCompartilhar, ocupado && styles.desabilitado]}
              onPress={compartilhar}
              disabled={ocupado}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ disabled: ocupado, busy: ocupado }}
            >
              <Ionicons name="share-social-outline" size={20} color={colors.white} />
              <Text style={styles.botaoTexto}>Compartilhar</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, backgroundColor: colors.gray[50] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.gray[200] },
  chipAtivo: { backgroundColor: colors.blue[600] },
  chipText: { fontSize: 14, color: colors.gray[700] },
  chipTextAtivo: { color: colors.white, fontWeight: '600' },
  navegacao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  seta: { padding: 8, borderRadius: 20, backgroundColor: colors.blue[50] },
  dia: { alignItems: 'center' },
  diaTexto: { fontSize: 18, fontWeight: '700', color: colors.gray[900] },
  diaRotulo: { fontSize: 12, color: colors.gray[500] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorText: { fontSize: 15, color: colors.gray[700], textAlign: 'center' },
  retry: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.blue[600] },
  retryText: { color: colors.white, fontWeight: '600' },
  corpo: { paddingBottom: 16, alignItems: 'center' },
  cupom: {
    width: '100%',
    maxWidth: 360,
    padding: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border.light,
    backgroundColor: colors.white,
  },
  mono: { fontFamily: mono, fontSize: 14, lineHeight: 20, color: colors.gray[900] },
  titulo: { textAlign: 'center', fontWeight: '700', fontSize: 15 },
  subtitulo: { textAlign: 'center', marginBottom: 8 },
  sorteio: { paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.gray[300] },
  extracao: { fontWeight: '700', marginBottom: 2 },
  primeiro: { fontWeight: '700' },
  acoes: { flexDirection: 'row', gap: 10 },
  botao: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoCompartilhar: { backgroundColor: colors.green[600] },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  desabilitado: { opacity: 0.4 },
});
