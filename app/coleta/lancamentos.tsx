import { colors } from '@/assets/styles/colors';
import { confirmar as perguntar } from '@/components/aposta/confirmar';
import { Screen } from '@/components/ui/screen';
import { ColetaService } from '@/services/coletaService';
import { reimprimirRecibo } from '@/services/coletaRecibos';
import type { LancamentoColeta, LancamentosResponse } from '@/types/coleta';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { rotuloTipo } from '@/utils/coletaHelpers';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function LancamentosScreen() {
  const [dados, setDados] = useState<LancamentosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requisicao = useRef(0);
  // Trava síncrona contra toque duplo em excluir (desde o diálogo) e reimprimir.
  const ocupadoRef = useRef(false);

  const carregar = useCallback(async ({ puxado = false, aviso = '' } = {}) => {
    const id = ++requisicao.current;
    if (puxado) setAtualizando(true);
    else setLoading(true);
    setError(null);
    try {
      const r = await ColetaService.lancamentos();
      if (id === requisicao.current) setDados(r);
    } catch (e) {
      if (id === requisicao.current) setError(aviso + (e instanceof Error ? e.message : 'Erro ao carregar os lançamentos.'));
    } finally {
      if (id === requisicao.current) {
        setLoading(false);
        setAtualizando(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const comTrava = async (acao: () => Promise<void>) => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    try {
      await acao();
    } finally {
      ocupadoRef.current = false;
    }
  };

  const reimprimir = (l: LancamentoColeta) =>
    comTrava(async () => {
      // Via original se a do lançamento não chegou a sair; 2ª via nos demais casos.
      const { resultado, segundaVia } = await reimprimirRecibo(l);
      if (!resultado.ok) {
        const via = segundaVia ? 'A 2ª via não foi impressa.' : 'A via original ainda não foi impressa.';
        Alert.alert('Impressão', `${via} ${resultado.mensagem}\n\nO lançamento continua registrado.`);
      }
    });

  const excluir = (l: LancamentoColeta) =>
    comTrava(async () => {
      if (!(await perguntar('Confirmação', 'Confirma a exclusão do item selecionado?', 'Excluir', 'Cancelar'))) return;
      try {
        await ColetaService.excluir(l.lancamento_id);
      } catch (e) {
        Alert.alert('Exclusão', e instanceof Error ? e.message : 'Não foi possível excluir.');
        return;
      }
      // Sai da lista já: se a recarga falhar, não sobra um item excluído para excluir de novo.
      setDados((d) => d && { ...d, lancamentos: d.lancamentos.filter((x) => x.lancamento_id !== l.lancamento_id) });
      await carregar({ aviso: 'Lançamento excluído. ' });
    });

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      {loading && !dados ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
        </View>
      ) : error && !dados ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.red[500]} />
          <Text style={styles.texto}>{error}</Text>
          <TouchableOpacity style={styles.botao} onPress={() => carregar()} accessibilityRole="button">
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : dados ? (
        <>
          {error ? (
            <View style={styles.aviso} accessibilityRole="alert">
              <Text style={styles.avisoTexto}>{`${error}\nA lista e os totais podem estar desatualizados.`}</Text>
              <TouchableOpacity onPress={() => carregar()} accessibilityRole="button">
                <Text style={styles.acaoTexto}>Atualizar</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <View style={styles.resumo}>
            <Text style={styles.resumoLinha}>{`Coletas: ${formatarMoeda(dados.totais.coleta)}`}</Text>
            <Text style={styles.resumoLinha}>{`Pagamentos: ${formatarMoeda(dados.totais.pagamento)}`}</Text>
          </View>
          <FlatList
            data={dados.lancamentos}
            keyExtractor={(l) => String(l.lancamento_id)}
            refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar({ puxado: true })} />}
            ListEmptyComponent={<Text style={styles.vazio}>Nenhum lançamento hoje.</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.cardTopo}>
                  <Text style={styles.nome}>{item.vendedor_nome}</Text>
                  <Text style={styles.hora}>{formatarDataHora(item.data_hora).slice(-5)}</Text>
                </View>
                <Text style={styles.valor}>{`${rotuloTipo(item.tipo)} · ${formatarMoeda(item.valor)}`}</Text>
                {item.observacao ? <Text style={styles.obs}>{item.observacao}</Text> : null}
                <View style={styles.acoes}>
                  <TouchableOpacity
                    onPress={() => reimprimir(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Reimprimir ${item.vendedor_nome}`}
                    style={styles.acao}
                  >
                    <Ionicons name="print-outline" size={18} color={colors.blue[600]} />
                    <Text style={styles.acaoTexto}>Reimprimir</Text>
                  </TouchableOpacity>
                  {item.permite_exclusao ? (
                    <TouchableOpacity
                      onPress={() => excluir(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${item.vendedor_nome}`}
                      style={styles.acao}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.red[500]} />
                      <Text style={[styles.acaoTexto, styles.acaoExcluir]}>Excluir</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            )}
          />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: 12, backgroundColor: colors.gray[50] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  texto: { fontSize: 15, color: colors.gray[600], textAlign: 'center' },
  botao: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, backgroundColor: colors.blue[600] },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, backgroundColor: colors.yellow[50], marginBottom: 8 },
  avisoTexto: { flex: 1, fontSize: 14, color: colors.gray[800] },
  resumo: { padding: 12, borderRadius: 10, backgroundColor: colors.blue[50], gap: 2, marginBottom: 8 },
  resumoLinha: { fontSize: 14, color: colors.gray[700] },
  vazio: { textAlign: 'center', marginTop: 32, color: colors.gray[500], fontSize: 15 },
  card: {
    padding: 12,
    marginBottom: 8,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.gray[200],
    gap: 4,
  },
  cardTopo: { flexDirection: 'row', justifyContent: 'space-between' },
  nome: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.gray[900] },
  hora: { fontSize: 13, color: colors.gray[500] },
  valor: { fontSize: 15, color: colors.gray[800] },
  obs: { fontSize: 13, color: colors.gray[500] },
  acoes: { flexDirection: 'row', gap: 16, marginTop: 4 },
  acao: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  acaoTexto: { fontSize: 14, color: colors.blue[600], fontWeight: '600' },
  acaoExcluir: { color: colors.red[500] },
});
