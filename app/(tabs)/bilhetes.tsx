import { colors } from '@/assets/styles/colors';
import { SeletorFaixaDatas } from '@/components/SeletorFaixaDatas';
import { Screen } from '@/components/ui/screen';
import { BilheteService } from '@/services/bilheteService';
import type { BilheteResumo, SituacaoBilhete } from '@/types/aposta';
import {
  acrescentarSemRepetir,
  formatarDataHora,
  formatarMoeda,
  intervaloDoPeriodo,
  temMaisPaginas,
  type PeriodoBilhetes,
} from '@/utils/bilheteHelpers';
import { rotuloPeriodo } from '@/utils/relatorioHelpers';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const PERIODOS: { valor: PeriodoBilhetes; rotulo: string }[] = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
];

const SITUACOES: { valor: SituacaoBilhete; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'ativos', rotulo: 'Ativos' },
  { valor: 'cancelados', rotulo: 'Cancelados' },
  { valor: 'premiados', rotulo: 'Premiados' },
];

const mensagemErro = (e: unknown) => (e instanceof Error ? e.message : 'Erro ao carregar bilhetes.');

export default function BilhetesScreen() {
  const [periodo, setPeriodo] = useState<PeriodoBilhetes | { dataInicio: string; dataFim: string }>('hoje');
  const [escolhendoFaixa, setEscolhendoFaixa] = useState(false);
  const faixa = typeof periodo === 'string' ? null : periodo;
  const [situacao, setSituacao] = useState<SituacaoBilhete>('todos');
  const [bilhetes, setBilhetes] = useState<BilheteResumo[]>([]);
  const [paginacao, setPaginacao] = useState({ total: 0, pagina: 0, por_pagina: 20 });
  const [loading, setLoading] = useState(true);
  const [loadingMais, setLoadingMais] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Descarta respostas de uma consulta já superada por outro filtro.
  const requisicao = useRef(0);
  // Filtro da lista em tela: ao voltar do detalhe com o mesmo filtro, atualiza sem limpar.
  const filtroCarregado = useRef<string | null>(null);
  const atualizandoSilencioso = useRef(false);
  // O que repetir no "Tentar novamente" do rodapé (página seguinte ou atualização).
  const repetirFalha = useRef<() => void>(() => {});

  const chaveFiltro = `${faixa ? `${faixa.dataInicio}_${faixa.dataFim}` : periodo}|${situacao}`;

  const buscar = useCallback(
    (pagina: number) =>
      BilheteService.lista({
        ...(typeof periodo === 'string' ? intervaloDoPeriodo(periodo) : periodo),
        situacao,
        pagina,
      }),
    [periodo, situacao],
  );

  const carregar = useCallback(
    async (pagina: number, modo: 'inicial' | 'mais' | 'refresh' = 'inicial') => {
      const id = ++requisicao.current;
      atualizandoSilencioso.current = false;
      if (modo === 'mais') setLoadingMais(true);
      else if (modo === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const r = await buscar(pagina);
        if (id !== requisicao.current) return;
        setBilhetes((atual) => (pagina === 1 ? r.bilhetes : acrescentarSemRepetir(atual, r.bilhetes)));
        setPaginacao({ total: r.total, pagina: r.pagina, por_pagina: r.por_pagina });
        filtroCarregado.current = chaveFiltro;
      } catch (e) {
        if (id !== requisicao.current) return;
        setError(mensagemErro(e));
        repetirFalha.current = () => carregar(pagina, modo);
      } finally {
        if (id === requisicao.current) {
          setLoading(false);
          setLoadingMais(false);
          setRefreshing(false);
        }
      }
    },
    [buscar, chaveFiltro],
  );

  // Rebusca as páginas já em tela sem spinner nem limpar a lista (mantém a rolagem).
  const atualizarSilencioso = useCallback(
    async (paginas: number) => {
      const id = ++requisicao.current;
      atualizandoSilencioso.current = true;
      // A consulta que esta substitui não limpa mais os próprios indicadores.
      setLoadingMais(false);
      setRefreshing(false);
      try {
        let ultima = await buscar(1);
        if (id !== requisicao.current) return;
        let lista = ultima.bilhetes;
        for (let p = 2; p <= paginas && temMaisPaginas(ultima); p++) {
          ultima = await buscar(p);
          if (id !== requisicao.current) return;
          lista = acrescentarSemRepetir(lista, ultima.bilhetes);
        }
        setBilhetes(lista);
        setPaginacao({ total: ultima.total, pagina: ultima.pagina, por_pagina: ultima.por_pagina });
        setError(null);
      } catch (e) {
        if (id !== requisicao.current) return;
        setError(mensagemErro(e));
        repetirFalha.current = () => carregar(1, 'refresh');
      } finally {
        if (id === requisicao.current) atualizandoSilencioso.current = false;
      }
    },
    [buscar, carregar],
  );

  const paginasEmTela = useRef(0);
  paginasEmTela.current = paginacao.pagina;

  // Ao focar a aba: com o mesmo filtro já em tela (volta do detalhe), atualiza sem perder a
  // posição; com filtro novo ou sem lista ainda, carrega do zero.
  useFocusEffect(
    useCallback(() => {
      if (filtroCarregado.current === chaveFiltro && paginasEmTela.current > 0) {
        atualizarSilencioso(paginasEmTela.current);
        return;
      }
      setBilhetes([]);
      // A lista saiu da tela: voltar ao filtro anterior antes da resposta também recarrega do zero.
      filtroCarregado.current = null;
      carregar(1);
    }, [chaveFiltro, carregar, atualizarSilencioso]),
  );

  const carregarMais = () => {
    if (loading || loadingMais || refreshing || atualizandoSilencioso.current) return;
    if (error || !temMaisPaginas(paginacao)) return;
    carregar(paginacao.pagina + 1, 'mais');
  };

  const renderItem = ({ item }: { item: BilheteResumo }) => {
    const cancelado = item.cancelado === 'S';
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => router.push({ pathname: '/bilhete/[id]', params: { id: String(item.jb_id) } })}
        testID={`bilhete-${item.jb_id}`}
      >
        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle}>Bilhete {String(item.bilhete_numero).padStart(6, '0')}</Text>
          <Text style={styles.cardSub}>{formatarDataHora(item.data_hora)}</Text>
          {item.nome_cliente ? <Text style={styles.cardSub}>{item.nome_cliente}</Text> : null}
        </View>
        <View style={styles.cardValor}>
          <Text style={[styles.valor, cancelado && styles.valorCancelado]}>
            {formatarMoeda(item.total_bilhete)}
          </Text>
          {cancelado ? <Text style={styles.badgeCancelado}>CANCELADO</Text> : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Screen safe="withTabBar" contentStyle={styles.content}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>Bilhetes</Text>
        <TouchableOpacity
          style={styles.lerQr}
          onPress={() => router.push('/bilhete/ler')}
          activeOpacity={0.8}
          testID="abrir-leitor"
          accessibilityLabel="Ler QR Code do bilhete"
        >
          <Ionicons name="qr-code-outline" size={20} color={colors.white} />
          <Text style={styles.lerQrText}>Ler QR</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.chips}>
        {PERIODOS.map((p) => (
          <TouchableOpacity
            key={p.valor}
            style={[styles.chip, periodo === p.valor && styles.chipAtivo]}
            onPress={() => setPeriodo(p.valor)}
          >
            <Text style={[styles.chipText, periodo === p.valor && styles.chipTextAtivo]}>{p.rotulo}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.chip, faixa && styles.chipAtivo]}
          onPress={() => setEscolhendoFaixa(true)}
        >
          <Text style={[styles.chipText, faixa && styles.chipTextAtivo]}>
            {faixa ? rotuloPeriodo(faixa.dataInicio, faixa.dataFim) : 'Período...'}
          </Text>
        </TouchableOpacity>
      </View>
      {escolhendoFaixa ? (
        <SeletorFaixaDatas
          hoje={intervaloDoPeriodo('hoje').dataFim}
          inicio={faixa?.dataInicio}
          fim={faixa?.dataFim}
          onAplicar={(dataInicio, dataFim) => {
            setPeriodo({ dataInicio, dataFim });
            setEscolhendoFaixa(false);
          }}
          onFechar={() => setEscolhendoFaixa(false)}
        />
      ) : null}
      <View style={styles.chips}>
        {SITUACOES.map((s) => (
          <TouchableOpacity
            key={s.valor}
            style={[styles.chip, situacao === s.valor && styles.chipAtivo]}
            onPress={() => setSituacao(s.valor)}
          >
            <Text style={[styles.chipText, situacao === s.valor && styles.chipTextAtivo]}>{s.rotulo}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && !refreshing ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
        </View>
      ) : error && bilhetes.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.red[500]} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retry} onPress={() => carregar(1)} activeOpacity={0.8}>
            <Text style={styles.retryText}>Tentar Novamente</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          testID="lista-bilhetes"
          data={bilhetes}
          keyExtractor={(b) => String(b.jb_id)}
          renderItem={renderItem}
          contentContainerStyle={styles.lista}
          onEndReached={carregarMais}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => carregar(1, 'refresh')} />
          }
          ListEmptyComponent={<Text style={styles.vazio}>Nenhum bilhete no período.</Text>}
          ListFooterComponent={
            loadingMais ? (
              <ActivityIndicator style={styles.rodape} color={colors.blue[600]} />
            ) : error && bilhetes.length > 0 ? (
              <View style={styles.rodapeErro} testID="erro-rodape">
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity
                  style={styles.retry}
                  onPress={() => repetirFalha.current()}
                  activeOpacity={0.8}
                >
                  <Text style={styles.retryText}>Tentar novamente</Text>
                </TouchableOpacity>
              </View>
            ) : null
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: colors.gray[900] },
  lerQr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.blue[600],
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  lerQrText: { color: colors.white, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.gray[100],
    borderWidth: 1,
    borderColor: colors.gray[200],
  },
  chipAtivo: { backgroundColor: colors.blue[600], borderColor: colors.blue[600] },
  chipText: { color: colors.gray[700], fontWeight: '600' },
  chipTextAtivo: { color: colors.white },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  errorText: { color: colors.gray[700], textAlign: 'center', paddingHorizontal: 24 },
  retry: {
    backgroundColor: colors.blue[600],
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryText: { color: colors.white, fontWeight: '600' },
  lista: { paddingTop: 8, paddingBottom: 24, gap: 10 },
  vazio: { textAlign: 'center', color: colors.text.muted, marginTop: 32 },
  rodape: { marginVertical: 16 },
  rodapeErro: { alignItems: 'center', gap: 8, marginVertical: 16 },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.gray[200],
  },
  cardInfo: { flex: 1, marginRight: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.gray[900] },
  cardSub: { color: colors.text.muted, marginTop: 2 },
  cardValor: { alignItems: 'flex-end', justifyContent: 'center' },
  valor: { fontSize: 16, fontWeight: '700', color: colors.gray[900] },
  valorCancelado: { color: colors.gray[400], textDecorationLine: 'line-through' },
  badgeCancelado: { marginTop: 4, color: colors.red[500], fontSize: 11, fontWeight: '700' },
});
