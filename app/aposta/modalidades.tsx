import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { useCarrinho } from '@/context/CarrinhoContext';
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
  StyleSheet,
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
      headerRight: () => (
        <TouchableOpacity
          onPress={() => router.push('/aposta/preview')}
          style={styles.cartButton}
          testID="cart-button"
        >
          <Ionicons name="cart-outline" size={28} color={colors.white} />
          {itensQuantidade > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{itensQuantidade}</Text>
            </View>
          )}
        </TouchableOpacity>
      ),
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
                ...(mod.qtd_max_palpites ? { maxPalpites: String(mod.qtd_max_palpites) } : {}),
              }
            : {}),
          ...(mod.palpites_cotados && mod.palpites_cotados.length > 0
            ? { palpitesCotados: JSON.stringify(mod.palpites_cotados) }
            : {}),
        },
      });
    }
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.screenContent} styleBarBottom={colors.black}>
      <Text style={styles.title}>Selecione a Modalidade</Text>
      {diaFechado ? (
        <View style={styles.avisoFechado} testID="aviso-dia-fechado" accessibilityRole="alert">
          <Ionicons name="lock-closed-outline" size={18} color={colors.red[500]} />
          <Text style={styles.avisoFechadoTexto}>
            Dia {formatarDataBR(diaFechado)} fechado. Novas vendas só a partir do próximo dia.
          </Text>
        </View>
      ) : null}

      {loading && !refreshing ? (
        <View style={styles.centerContainer} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
          <Text style={styles.loadingText}>Carregando modalidades...</Text>
        </View>
      ) : error && modalidades.length === 0 ? (
        <View style={styles.centerContainer} testID="error-container">
          <Ionicons name="alert-circle-outline" size={48} color={colors.red[500]} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => carregarModalidades()}
            activeOpacity={0.8}
            testID="retry-button"
          >
            <Text style={styles.retryButtonText}>Tentar Novamente</Text>
          </TouchableOpacity>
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
              colors={[colors.blue[600]]}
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
                style={[styles.card, ok ? styles.cardActive : styles.cardInactive]}
                activeOpacity={0.85}
                testID={`modalidade-card-${item.id}`}
              >
                <View style={styles.cardInfo}>
                  <Text style={[styles.cardName, !ok && styles.cardNameInactive]}>
                    {item.nome}
                  </Text>
                  <Text style={styles.cardDigits}>{descricaoEntrada(item)}</Text>
                </View>
                <View style={[styles.siglaWrap, ok ? styles.siglaActive : styles.siglaInactive]}>
                  <Text style={[styles.siglaText, !ok && styles.siglaTextInactive]}>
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

const styles = StyleSheet.create({
  avisoFechado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.red[50],
  },
  avisoFechadoTexto: { flex: 1, fontSize: 14, color: colors.gray[800] },
  screenContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  listContent: {
    paddingBottom: 24,
  },
  cartButton: {
    marginRight: 16,
    position: 'relative',
    padding: 8,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: colors.red[500],
    borderRadius: 999,
    // minWidth (nao width) porque o carrinho chega a 150 itens.
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.gray[500],
    marginBottom: 12,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.gray[600],
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.red[500],
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: colors.blue[600],
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    color: colors.gray[500],
    fontSize: 14,
    textAlign: 'center',
  },
  card: {
    padding: 20,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  cardActive: {
    backgroundColor: colors.white,
    borderColor: colors.blue[200],
    opacity: 1,
  },
  cardInactive: {
    backgroundColor: colors.gray[100],
    borderColor: colors.border.light,
    opacity: 0.5,
  },
  cardInfo: {
    flex: 1,
  },
  cardName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.gray[900],
  },
  cardNameInactive: {
    color: colors.gray[400],
  },
  cardDigits: {
    color: colors.gray[500],
    fontSize: 14,
    marginTop: 4,
  },
  siglaWrap: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  siglaActive: {
    backgroundColor: colors.blue[100],
  },
  siglaInactive: {
    backgroundColor: colors.gray[200],
  },
  siglaText: {
    fontWeight: '700',
    fontSize: 14,
    color: colors.blue[700],
  },
  siglaTextInactive: {
    color: colors.gray[400],
  },
});
