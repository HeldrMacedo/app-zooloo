import { tipografia } from '@/assets/styles/tipografia';
import { confirmar as perguntar } from '@/components/aposta/confirmar';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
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
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function LancamentosScreen() {
  const styles = useStyles();
  const { cores } = useTema();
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
          <ActivityIndicator size="large" color={cores.texto} />
        </View>
      ) : error && !dados ? (
        <View style={styles.center}>
          <ErroComRepetir mensagem={error} onRepetir={() => carregar()} />
        </View>
      ) : dados ? (
        <>
          {error ? (
            <View style={styles.aviso} accessibilityRole="alert">
              <Text style={styles.avisoTexto}>{`${error}\nA lista e os totais podem estar desatualizados.`}</Text>
              <TouchableOpacity onPress={() => carregar()} accessibilityRole="button" style={styles.acao}>
                <Text style={[styles.acaoTexto, styles.avisoAcao]}>Atualizar</Text>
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
            refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar({ puxado: true })} tintColor={cores.texto} />}
            ListEmptyComponent={<Text style={styles.vazio}>Nenhum lançamento hoje.</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.cardTopo}>
                  <Text style={styles.nome}>{item.vendedor_nome}</Text>
                  <Text style={styles.hora}>{formatarDataHora(item.data_hora).slice(-5)}</Text>
                </View>
                <View style={styles.cardTopo}>
                  <Text style={styles.tipo}>{rotuloTipo(item.tipo)}</Text>
                  <Text style={styles.valor}>{formatarMoeda(item.valor)}</Text>
                </View>
                {item.observacao ? <Text style={styles.obs}>{item.observacao}</Text> : null}
                <View style={styles.acoes}>
                  <TouchableOpacity
                    onPress={() => reimprimir(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Reimprimir ${item.vendedor_nome}`}
                    style={styles.acao}
                  >
                    <Icone nome="imprimir" tamanho={18} cor={cores.link} />
                    <Text style={styles.acaoTexto}>Reimprimir</Text>
                  </TouchableOpacity>
                  {item.permite_exclusao ? (
                    <TouchableOpacity
                      onPress={() => excluir(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${item.vendedor_nome}`}
                      style={styles.acao}
                    >
                      <Ionicons name="trash" size={18} color={cores.erro} />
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

const useStyles = criarEstilos((cores) => ({
  content: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: cores.alertaFundo,
    marginBottom: 12,
  },
  avisoTexto: { ...tipografia.apoio, flex: 1, color: cores.alerta },
  avisoAcao: { color: cores.alerta, textDecorationLine: 'underline' },
  resumo: { padding: 16, borderRadius: 20, backgroundColor: cores.superficieApoio, gap: 2, marginBottom: 12 },
  resumoLinha: { ...tipografia.rotulo, fontVariant: ['tabular-nums'], color: cores.texto },
  vazio: { ...tipografia.texto, textAlign: 'center', marginTop: 32, color: cores.textoApoio },
  card: {
    padding: 16,
    marginBottom: 10,
    borderRadius: 20,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    gap: 4,
  },
  cardTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nome: { ...tipografia.rotulo, fontSize: 16, lineHeight: 22, flex: 1, color: cores.texto },
  hora: { ...tipografia.apoio, color: cores.textoApoio },
  tipo: { ...tipografia.texto, color: cores.texto },
  valor: { ...tipografia.valor, fontSize: 18, lineHeight: 24, flexShrink: 1, textAlign: 'right', color: cores.texto },
  obs: { ...tipografia.apoio, color: cores.textoApoio },
  acoes: { flexDirection: 'row', gap: 20 },
  acao: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  acaoTexto: { ...tipografia.rotulo, color: cores.link },
  acaoExcluir: { color: cores.erro },
}));
