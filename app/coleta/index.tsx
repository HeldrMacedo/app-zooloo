import { tipografia } from '@/assets/styles/tipografia';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Opcao } from '@/components/ui/opcao';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { ColetaService } from '@/services/coletaService';
import type { SaldosResponse } from '@/types/coleta';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { filtrarPontos, rotuloSaldo, type FiltroSaldo } from '@/utils/coletaHelpers';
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

const FILTROS: { id: FiltroSaldo; rotulo: string }[] = [
  { id: 'T', rotulo: 'Todos' },
  { id: 'D', rotulo: 'Deve' },
  { id: 'H', rotulo: 'A receber' },
];

export default function SaldosScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const [dados, setDados] = useState<SaldosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroSaldo>('T');
  const requisicao = useRef(0);

  const carregar = useCallback(async (puxado = false) => {
    const id = ++requisicao.current;
    if (puxado) setAtualizando(true);
    else setLoading(true);
    setError(null);
    try {
      const r = await ColetaService.saldos();
      if (id === requisicao.current) setDados(r);
    } catch (e) {
      if (id === requisicao.current) setError(e instanceof Error ? e.message : 'Erro ao carregar os saldos.');
    } finally {
      if (id === requisicao.current) {
        setLoading(false);
        setAtualizando(false);
      }
    }
  }, []);

  // Recarrega ao voltar de um lançamento: o saldo muda.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const pontos = dados ? filtrarPontos(dados.pontos, filtro) : [];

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
          <View style={styles.resumo}>
            <Text style={styles.resumoTitulo}>{`${dados.totais.qtd_pontos} pontos`}</Text>
            {dados.saldo_desde ? (
              <Text style={styles.resumoLinha}>{`Saldo desde ${dados.saldo_desde.split('-').reverse().join('/')}`}</Text>
            ) : null}
            <Text style={styles.resumoLinha}>{`A coletar: ${formatarMoeda(dados.totais.a_coletar)}`}</Text>
            <Text style={styles.resumoLinha}>{`A pagar: ${formatarMoeda(dados.totais.a_pagar)}`}</Text>
          </View>

          <View style={styles.filtros}>
            {FILTROS.map((f) => (
              <Opcao key={f.id} titulo={f.rotulo} selecionada={filtro === f.id} onPress={() => setFiltro(f.id)} />
            ))}
          </View>

          <FlatList
            data={pontos}
            keyExtractor={(p) => String(p.vendedor_id)}
            refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar(true)} tintColor={cores.texto} />}
            ListEmptyComponent={
              <Text style={styles.vazio}>
                {dados.pontos.length === 0 ? 'Nenhum ponto na sua carteira.' : 'Nenhum ponto neste filtro.'}
              </Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.card}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/coleta/lancamento',
                    params: { vendedor_id: String(item.vendedor_id) },
                  })
                }
              >
                <View style={styles.cardTopo}>
                  <Text style={styles.nome}>{item.nome}</Text>
                  <Text style={[styles.saldo, item.saldo_atual > 0 && styles.saldoDeve, item.saldo_atual < 0 && styles.saldoReceber]}>
                    {rotuloSaldo(item.saldo_atual)}
                  </Text>
                </View>
                <Text style={styles.detalhe}>
                  {`Dia: ${formatarMoeda(item.saldo_dia)} · Acertado: ${formatarMoeda(item.acertado_dia)}`}
                </Text>
              </TouchableOpacity>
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
  resumo: { padding: 16, borderRadius: 20, backgroundColor: cores.superficieApoio, gap: 2, marginBottom: 12 },
  resumoTitulo: { ...tipografia.secao, color: cores.texto },
  resumoLinha: { ...tipografia.apoio, fontVariant: ['tabular-nums'], color: cores.texto },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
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
  cardTopo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  nome: { ...tipografia.rotulo, fontSize: 16, lineHeight: 22, flexShrink: 1, color: cores.texto },
  saldo: { ...tipografia.valor, fontSize: 16, lineHeight: 22, marginLeft: 'auto', textAlign: 'right', color: cores.textoApoio },
  saldoDeve: { color: cores.erro },
  saldoReceber: { color: cores.sucesso },
  detalhe: { ...tipografia.apoio, fontVariant: ['tabular-nums'], color: cores.textoApoio },
}));
