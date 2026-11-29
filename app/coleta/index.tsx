import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { ColetaService } from '@/services/coletaService';
import type { SaldosResponse } from '@/types/coleta';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { filtrarPontos, rotuloSaldo, type FiltroSaldo } from '@/utils/coletaHelpers';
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

const FILTROS: { id: FiltroSaldo; rotulo: string }[] = [
  { id: 'T', rotulo: 'Todos' },
  { id: 'D', rotulo: 'Deve' },
  { id: 'H', rotulo: 'A receber' },
];

export default function SaldosScreen() {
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
              <TouchableOpacity
                key={f.id}
                onPress={() => setFiltro(f.id)}
                style={[styles.chip, filtro === f.id && styles.chipAtivo]}
                accessibilityRole="button"
                accessibilityState={{ selected: filtro === f.id }}
              >
                <Text style={[styles.chipTexto, filtro === f.id && styles.chipTextoAtivo]}>{f.rotulo}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <FlatList
            data={pontos}
            keyExtractor={(p) => String(p.vendedor_id)}
            refreshControl={<RefreshControl refreshing={atualizando} onRefresh={() => carregar(true)} />}
            ListEmptyComponent={
              <Text style={styles.vazio}>
                {dados.pontos.length === 0 ? 'Nenhum ponto na sua carteira.' : 'Nenhum ponto neste filtro.'}
              </Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.8}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/coleta/lancamento',
                    params: {
                      vendedor_id: String(item.vendedor_id),
                      nome: item.nome,
                      tipo_sugerido: item.tipo_sugerido ?? '',
                    },
                  })
                }
              >
                <View style={styles.cardTopo}>
                  <Text style={styles.nome}>{item.nome}</Text>
                  <Text style={[styles.saldo, item.saldo_atual < 0 && styles.saldoReceber]}>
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

const styles = StyleSheet.create({
  content: { flex: 1, padding: 12, backgroundColor: colors.gray[50] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  texto: { fontSize: 15, color: colors.gray[600], textAlign: 'center' },
  botao: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  resumo: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.blue[50],
    gap: 2,
    marginBottom: 8,
  },
  resumoTitulo: { fontSize: 16, fontWeight: '700', color: colors.gray[900] },
  resumoLinha: { fontSize: 14, color: colors.gray[700] },
  filtros: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.gray[200],
  },
  chipAtivo: { backgroundColor: colors.blue[600] },
  chipTexto: { fontSize: 14, color: colors.gray[700] },
  chipTextoAtivo: { color: colors.white, fontWeight: '600' },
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
  cardTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nome: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.gray[900] },
  saldo: { fontSize: 15, fontWeight: '700', color: colors.red[500] },
  saldoReceber: { color: colors.green[700] },
  detalhe: { fontSize: 13, color: colors.gray[500] },
});
