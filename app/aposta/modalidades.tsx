import { tipografia } from '@/assets/styles/tipografia';
import { BotaoCarrinho } from '@/components/aposta/BotaoCarrinho';
import { Botao } from '@/components/ui/botao';
import { Screen } from '@/components/ui/screen';
import { useCarrinho } from '@/context/CarrinhoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { ApostaService } from '@/services/apostaService';
import { RelatorioService } from '@/services/relatorioService';
import { Modalidade } from '@/types/aposta';
import { formatarDataBR } from '@/utils/datasSorteio';
import { ehJogoInstantaneo } from '@/utils/jogoInstantaneo';
import { regraDaModalidade } from '@/utils/palpiteRegras';
import { numberParam } from '@/utils/routeParams';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

// Ativa no backend e com fluxo de entrada no app (bilhetinho, por exemplo, não tem).
const disponivel = (mod: Modalidade) =>
  Boolean(mod.ativa) && regraDaModalidade(mod).tipo !== 'nao_suportada';

const descricaoEntrada = (mod: Modalidade): string => {
  const regra = regraDaModalidade(mod);
  switch (regra.tipo) {
    case 'nao_suportada':
      return 'Indisponível no app';
    case 'grupo':
      return 'Grupo de 01 a 25';
    case 'invertida':
      return `${regra.minDigitos} a ${regra.maxDigitos} dígitos`;
    case 'combinacao':
      return `${regra.partes} ${regra.faixa === 'grupo' ? 'grupos' : 'dezenas'}`;
    default:
      return `${regra.maxDigitos} dígitos`;
  }
};

export default function ModalidadesScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  // 1 = Jogo do Bicho; 5 = jogos instantâneos (mesmo fluxo, carrinho próprio).
  const filtroBanca = numberParam(params.filtroBanca, 1);
  const instantaneo = ehJogoInstantaneo(filtroBanca);
  const { itensQuantidade } = useCarrinho();

  const [modalidades, setModalidades] = useState<Modalidade[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Dia já fechado (AAAA-MM-DD): avisa antes de montar o carrinho. Quem bloqueia é o backend.
  const [diaFechado, setDiaFechado] = useState<string | null>(null);

  const carregarModalidades = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await ApostaService.listarModalidades(filtroBanca);
      setModalidades(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar modalidades.';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filtroBanca]);

  useEffect(() => {
    carregarModalidades();
  }, [carregarModalidades]);

  useEffect(() => {
    let ativo = true;
    RelatorioService.situacaoFechamento()
      .then((s) => {
        if (ativo) setDiaFechado(s.fechado ? s.data : null);
      })
      // Só um aviso: sem rede, a venda segue e o backend decide.
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      ...(instantaneo ? { title: 'Mod. Instantânea' } : {}),
      headerRight: () => <BotaoCarrinho quantidade={itensQuantidade} />,
    });
  }, [navigation, itensQuantidade, instantaneo]);

  const handleSelect = (mod: Modalidade) => {
    if (disponivel(mod)) {
      router.push({
        pathname: '/aposta/palpites',
        params: {
          modalidadeId: String(mod.id),
          modalidadeNome: mod.nome,
          modalidadeSigla: mod.sigla,
          digitos: String(mod.digitos),
          qtdColocacao: String(mod.qtd_colocacao_premio ?? 1),
          ...(instantaneo
            ? {
                filtroBanca: String(filtroBanca),
                qtdPremios: String(mod.qtd_premios ?? 1),
              }
            : {}),
          ...(mod.qtd_max_palpites ? { maxPalpites: String(mod.qtd_max_palpites) } : {}),
          ...(mod.palpites_cotados && mod.palpites_cotados.length > 0
            ? { palpitesCotados: JSON.stringify(mod.palpites_cotados) }
            : {}),
        },
      });
    }
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.screenContent}>
      <Text style={styles.title}>Selecione a Modalidade</Text>
      {diaFechado ? (
        <View style={styles.avisoFechado} testID="aviso-dia-fechado" accessibilityRole="alert">
          <Ionicons name="lock-closed" size={20} color={cores.erro} />
          <Text style={styles.avisoFechadoTexto}>
            Dia {formatarDataBR(diaFechado)} fechado. Novas vendas só a partir do próximo dia.
          </Text>
        </View>
      ) : null}

      {loading && !refreshing ? (
        <View style={styles.centerContainer} testID="loading-indicator">
          <ActivityIndicator size="large" color={cores.texto} />
          <Text style={styles.loadingText}>Carregando modalidades...</Text>
        </View>
      ) : error && modalidades.length === 0 ? (
        <View style={styles.centerContainer} testID="error-container">
          <Ionicons name="alert-circle" size={48} color={cores.erro} />
          <Text style={styles.errorText}>{error}</Text>
          <Botao titulo="Tentar Novamente" onPress={() => carregarModalidades()} testID="retry-button" />
        </View>
      ) : (
        <FlatList
          data={modalidades}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => carregarModalidades(true)}
              colors={[cores.botaoTexto]}
              progressBackgroundColor={cores.botao}
              tintColor={cores.texto}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Nenhuma modalidade cadastrada encontrada.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const ok = disponivel(item);
            return (
              <TouchableOpacity
                onPress={() => handleSelect(item)}
                disabled={!ok}
                style={[styles.card, !ok && styles.cardInactive]}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ disabled: !ok }}
                testID={`modalidade-card-${item.id}`}
              >
                <View style={styles.cardInfo}>
                  <Text style={[styles.cardName, !ok && styles.textoInativo]}>
                    {item.nome}
                  </Text>
                  <Text style={styles.cardDigits}>{descricaoEntrada(item)}</Text>
                </View>
                <View style={[styles.siglaWrap, !ok && styles.siglaInactive]}>
                  <Text style={[styles.siglaText, !ok && styles.textoInativo]}>
                    {item.sigla}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  avisoFechado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: cores.erroFundo,
  },
  avisoFechadoTexto: { ...tipografia.apoio, flex: 1, color: cores.texto },
  screenContent: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  listContent: { paddingBottom: 24 },
  title: { ...tipografia.texto, color: cores.textoApoio, marginBottom: 12 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { ...tipografia.apoio, marginTop: 12, color: cores.textoApoio },
  errorText: { ...tipografia.texto, marginTop: 12, marginBottom: 16, color: cores.erro, textAlign: 'center' },
  emptyContainer: { padding: 32, alignItems: 'center' },
  emptyText: { ...tipografia.texto, color: cores.textoApoio, textAlign: 'center' },
  card: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardInactive: { backgroundColor: cores.fundo },
  cardInfo: { flex: 1 },
  cardName: { ...tipografia.secao, color: cores.texto },
  cardDigits: { ...tipografia.apoio, color: cores.textoApoio, marginTop: 2 },
  siglaWrap: {
    minWidth: 48,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.abaAtiva,
  },
  siglaInactive: { backgroundColor: 'transparent' },
  siglaText: { ...tipografia.rotulo, color: cores.abaAtivaTexto },
  textoInativo: { color: cores.textoApoio },
}));
