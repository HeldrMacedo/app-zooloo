import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { SeletorFaixaDatas } from '@/components/SeletorFaixaDatas';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Opcao } from '@/components/ui/opcao';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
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
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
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
  const styles = useStyles();
  const { cores } = useTema();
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
        accessibilityRole="button"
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
          testID="abrir-leitor"
          accessibilityRole="button"
          accessibilityLabel="Ler QR Code do bilhete"
        >
          <Icone nome="ler-qr" tamanho={20} cor={cores.botaoTexto} />
          <Text style={styles.lerQrText}>Ler QR</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.chips}>
        {PERIODOS.map((p) => (
          <Opcao key={p.valor} titulo={p.rotulo} selecionada={periodo === p.valor} onPress={() => setPeriodo(p.valor)} />
        ))}
        <Opcao
          titulo={faixa ? rotuloPeriodo(faixa.dataInicio, faixa.dataFim) : 'Período...'}
          selecionada={!!faixa}
          onPress={() => setEscolhendoFaixa(true)}
        />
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
          <Opcao key={s.valor} titulo={s.rotulo} selecionada={situacao === s.valor} onPress={() => setSituacao(s.valor)} />
        ))}
      </View>

      {loading && !refreshing ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={cores.texto} />
        </View>
      ) : error && bilhetes.length === 0 ? (
        <View style={styles.center}>
          <ErroComRepetir mensagem={error} onRepetir={() => carregar(1)} textoBotao="Tentar Novamente" />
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
            <RefreshControl refreshing={refreshing} onRefresh={() => carregar(1, 'refresh')} tintColor={cores.texto} />
          }
          ListEmptyComponent={<Text style={styles.vazio}>Nenhum bilhete no período.</Text>}
          ListFooterComponent={
            loadingMais ? (
              <ActivityIndicator style={styles.rodape} color={cores.texto} />
            ) : error && bilhetes.length > 0 ? (
              <View testID="erro-rodape">
                <ErroComRepetir mensagem={error} onRepetir={() => repetirFalha.current()} />
              </View>
            ) : null
          }
        />
      )}
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  content: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { ...tipografia.titulo, flexShrink: 1, color: cores.texto },
  lerQr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: cores.botao,
  },
  lerQrText: { ...tipografia.rotulo, color: cores.botaoTexto },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  lista: { paddingTop: 8, paddingBottom: 24, gap: 10 },
  vazio: { ...tipografia.texto, textAlign: 'center', color: cores.textoApoio, marginTop: 32 },
  rodape: { marginVertical: 16 },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: cores.superficie,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  cardInfo: { flex: 1, marginRight: 12 },
  cardTitle: { ...tipografia.rotulo, fontSize: 16, lineHeight: 22, color: cores.texto },
  cardSub: { ...tipografia.apoio, color: cores.textoApoio },
  cardValor: { alignItems: 'flex-end', justifyContent: 'center' },
  valor: { ...tipografia.valor, fontSize: 18, lineHeight: 24, color: cores.texto },
  valorCancelado: { color: cores.textoApoio, textDecorationLine: 'line-through' },
  badgeCancelado: { ...tipografia.apoio, fontFamily: fontFamily.forte, color: cores.erro },
}));
