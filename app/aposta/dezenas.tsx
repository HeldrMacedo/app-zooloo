import { colors } from '@/assets/styles/colors';
import GradeDezenas from '@/components/aposta/GradeDezenas';
import LoteDezenasModal from '@/components/aposta/LoteDezenasModal';
import SeletorModalidadeDezenas from '@/components/aposta/SeletorModalidadeDezenas';
import { Screen } from '@/components/ui/screen';
import { useCarrinho } from '@/context/CarrinhoContext';
import { ApostaService } from '@/services/apostaService';
import type { ApostaItem, Modalidade } from '@/types/aposta';
import { formatarMoeda, limparValorDigitado } from '@/utils/bilheteHelpers';
import {
  JOGOS_DEZENAS,
  ajustarAModalidade,
  alternarDezena,
  gerarLote,
  possivelRetorno,
  sortearDezenas,
} from '@/utils/cartelaDezenas';
import { numberParam } from '@/utils/routeParams';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

/** Modalidades vendáveis da cartela, da menor para a maior quantidade de dezenas. */
const modalidadesDaCartela = (lista: Modalidade[]) =>
  lista
    .filter((m) => m.ativa && Number(m.qtd_dezenas) > 0 && Number(m.qtd_dezenas_grade) > 0)
    .sort((a, b) => Number(a.qtd_dezenas) - Number(b.qtd_dezenas));

const textoFaltam = (faltam: number) => {
  if (faltam <= 0) return 'Cartela completa';
  return faltam === 1 ? 'Falta 1 dezena' : `Faltam ${faltam} dezenas`;
};

const textoLote = (geradas: number, pedidas: number) => {
  const base = geradas === 1 ? '1 cartela adicionada ao carrinho' : `${geradas} cartelas adicionadas ao carrinho`;
  if (geradas >= pedidas) return `${base}.`;
  const diferentes = geradas === 1 ? 'só existe 1 cartela diferente' : `só existem ${geradas} cartelas diferentes`;
  return `${base} (${diferentes} nessa modalidade).`;
};

export default function DezenasScreen() {
  const navigation = useNavigation();
  const params = useLocalSearchParams();
  const filtroBanca = numberParam(params.filtroBanca, 0);
  const jogo = JOGOS_DEZENAS[filtroBanca];
  const { adicionarItem, adicionarItens, itensQuantidade, getTotalEstimado } = useCarrinho();

  const [modalidades, setModalidades] = useState<Modalidade[]>([]);
  const [modalidade, setModalidade] = useState<Modalidade | null>(null);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [valorStr, setValorStr] = useState('');
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [loteAberto, setLoteAberto] = useState(false);

  const qtd = modalidade?.qtd_dezenas ?? 0;
  const grade = modalidade?.qtd_dezenas_grade ?? 0;
  const valor = Number(valorStr.replace(',', '.')) || 0;
  const completa = qtd > 0 && marcadas.length === qtd;
  const podeAdicionar = completa && valor > 0;
  const totalCarrinho = getTotalEstimado();

  const carregar = useCallback(async () => {
    if (!jogo) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErro(null);
    try {
      const lista = modalidadesDaCartela(await ApostaService.listarModalidades(filtroBanca));
      setModalidades(lista);
      setModalidade((atual) => lista.find((m) => m.id === atual?.id) ?? lista[0] ?? null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar modalidades.');
    } finally {
      setLoading(false);
    }
  }, [filtroBanca, jogo]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: jogo?.nome ?? 'Cartela',
      headerRight: () => (
        <TouchableOpacity
          onPress={() => router.push('/aposta/preview')}
          style={styles.carrinho}
          testID="cart-button"
          accessibilityLabel={`Carrinho com ${itensQuantidade} apostas`}
        >
          {itensQuantidade > 0 ? <Text style={styles.carrinhoTotal}>{formatarMoeda(totalCarrinho)}</Text> : null}
          <View>
            <Ionicons name="cart-outline" size={28} color={colors.white} />
            {itensQuantidade > 0 ? (
              <View style={styles.carrinhoBadge}>
                <Text style={styles.carrinhoBadgeTexto}>{itensQuantidade}</Text>
              </View>
            ) : null}
          </View>
        </TouchableOpacity>
      ),
    });
  }, [navigation, jogo, itensQuantidade, totalCarrinho]);

  const montarItem = (mod: Modalidade, palpites: string[], valorItem: number): Omit<ApostaItem, 'id_interno'> => ({
    filtro_banca: filtroBanca,
    modalidade: mod,
    palpites,
    // O backend fixa as colocações que a apuração paga (Quininha/Seninha 1º ao 3º, Lotinha 1º).
    colocacao_inicial: 1,
    colocacao_final: 1,
    valor_palpite: valorItem,
    total_item: valorItem,
    bitT_rateado: true,
  });

  const selecionarModalidade = (mod: Modalidade) => {
    setModalidade(mod);
    setMarcadas((atuais) => ajustarAModalidade(atuais, mod.qtd_dezenas ?? 0, mod.qtd_dezenas_grade ?? 0));
  };

  const alternar = useCallback(
    (dezena: string) => {
      setAviso(null);
      setMarcadas((atuais) => alternarDezena(atuais, dezena, qtd));
    },
    [qtd],
  );

  const adicionar = () => {
    // Cartela completa implica modalidade escolhida.
    if (!podeAdicionar) return;
    try {
      adicionarItem(montarItem(modalidade!, marcadas, valor));
      setMarcadas([]);
      setAviso('Cartela adicionada ao carrinho.');
    } catch (e) {
      Alert.alert('Não foi possível adicionar', (e as Error).message);
    }
  };

  const confirmarLote = (mod: Modalidade, valorLote: number, quantidade: number) => {
    const cartelas = gerarLote(quantidade, mod.qtd_dezenas ?? 0, mod.qtd_dezenas_grade ?? 0);
    try {
      adicionarItens(cartelas.map((c) => montarItem(mod, c, valorLote)));
      setLoteAberto(false);
      setAviso(textoLote(cartelas.length, quantidade));
    } catch (e) {
      Alert.alert('Não foi possível adicionar', (e as Error).message);
    }
  };

  if (!jogo) {
    return (
      <Screen safe="withHeader" contentStyle={styles.centro}>
        <Text style={styles.mensagem}>Jogo inválido.</Text>
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen safe="withHeader" contentStyle={styles.centro}>
        <ActivityIndicator size="large" color={colors.brand.primary} testID="loading-indicator" />
      </Screen>
    );
  }

  if (erro || !modalidade) {
    return (
      <Screen safe="withHeader" contentStyle={styles.centro}>
        <Text style={styles.mensagem}>{erro ?? 'Nenhuma modalidade ativa para este jogo.'}</Text>
        {erro ? (
          <TouchableOpacity style={styles.botaoTentar} onPress={carregar} testID="retry-button">
            <Text style={styles.botaoTentarTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        ) : null}
      </Screen>
    );
  }

  const retorno = possivelRetorno(valor, modalidade.multiplicador_colocacao_01 ?? 0);

  return (
    <Screen safe="withHeader" contentStyle={styles.tela} styleBarBottom={colors.black}>
      <View style={styles.topo}>
        <SeletorModalidadeDezenas
          modalidades={modalidades}
          selecionadaId={modalidade.id}
          onSelecionar={selecionarModalidade}
        />

        <View style={styles.linhaValor}>
          <View style={styles.campoValor}>
            <Text style={styles.rotulo}>Valor da cartela</Text>
            <View style={styles.inputValorWrap}>
              <Text style={styles.prefixo}>R$</Text>
              <TextInput
                style={styles.inputValor}
                keyboardType="numeric"
                placeholder="0,00"
                placeholderTextColor={colors.text.placeholder}
                value={valorStr}
                onChangeText={(t) => setValorStr(limparValorDigitado(t))}
                accessibilityLabel="Valor da cartela"
              />
            </View>
          </View>
          <View style={styles.campoRetorno}>
            <Text style={styles.rotulo}>Possível retorno</Text>
            <Text style={styles.retorno} testID="possivel-retorno">
              {formatarMoeda(retorno)}
            </Text>
          </View>
        </View>

        <View style={styles.progresso}>
          <View style={styles.progressoTextos}>
            <Text style={[styles.faltam, completa && styles.faltamCompleta]}>
              {marcadas.length === 0 ? `Marque ${qtd} dezenas` : textoFaltam(qtd - marcadas.length)}
            </Text>
            <Text style={styles.contagem}>
              {marcadas.length}/{qtd}
            </Text>
          </View>
          <View style={styles.barra}>
            <View
              style={[
                styles.barraCheia,
                completa && styles.barraCompleta,
                { width: `${(marcadas.length / qtd) * 100}%` },
              ]}
            />
          </View>
          {aviso ? (
            <Text style={styles.aviso} testID="aviso-cartela" accessibilityLiveRegion="polite">
              {aviso}
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView style={styles.rolagem} contentContainerStyle={styles.rolagemConteudo}>
        <GradeDezenas grade={grade} marcadas={marcadas} limite={qtd} onAlternar={alternar} />
      </ScrollView>

      <View style={styles.rodape}>
        <View style={styles.acoesSecundarias}>
          <TouchableOpacity
            style={styles.botaoSecundario}
            onPress={() => {
              setAviso(null);
              setMarcadas(sortearDezenas(qtd, grade));
            }}
            testID="botao-surpresa"
          >
            <Ionicons name="shuffle" size={20} color={colors.brand.primary} />
            <Text style={styles.botaoSecundarioTexto}>Surpresa</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.botaoSecundario} onPress={() => setLoteAberto(true)} testID="botao-lote">
            <Ionicons name="copy-outline" size={20} color={colors.brand.primary} />
            <Text style={styles.botaoSecundarioTexto}>Lote</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.botaoSecundario}
            onPress={() => {
              setAviso(null);
              setMarcadas([]);
            }}
            testID="botao-limpar"
          >
            <Ionicons name="close-circle-outline" size={20} color={colors.brand.primary} />
            <Text style={styles.botaoSecundarioTexto}>Limpar</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.botaoAdicionar, !podeAdicionar && styles.botaoAdicionarDesativado]}
          onPress={adicionar}
          disabled={!podeAdicionar}
          accessibilityState={{ disabled: !podeAdicionar }}
          testID="botao-adicionar"
        >
          <Text style={styles.botaoAdicionarTexto}>
            {completa && valor <= 0 ? 'Digite o valor da cartela' : 'Adicionar ao carrinho'}
          </Text>
        </TouchableOpacity>
      </View>

      {loteAberto ? (
        <LoteDezenasModal
          modalidades={modalidades}
          modalidadeInicial={modalidade}
          valorInicial={valorStr}
          onConfirmar={confirmarLote}
          onFechar={() => setLoteAberto(false)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  mensagem: {
    fontSize: 16,
    color: colors.text.body,
    textAlign: 'center',
  },
  botaoTentar: {
    marginTop: 16,
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 10,
    justifyContent: 'center',
    backgroundColor: colors.brand.primary,
  },
  botaoTentarTexto: {
    color: colors.white,
    fontWeight: '700',
  },
  tela: {
    flex: 1,
    backgroundColor: colors.background.screen,
  },
  topo: {
    paddingTop: 12,
    backgroundColor: colors.background.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.default,
  },
  linhaValor: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  campoValor: {
    flex: 1,
  },
  campoRetorno: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  rotulo: {
    fontSize: 13,
    color: colors.text.muted,
    marginBottom: 4,
  },
  inputValorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 10,
    paddingHorizontal: 10,
    backgroundColor: colors.background.input,
  },
  prefixo: {
    fontSize: 16,
    color: colors.text.muted,
    marginRight: 4,
  },
  inputValor: {
    flex: 1,
    fontSize: 20,
    fontWeight: '600',
    color: colors.text.body,
  },
  retorno: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: colors.green[700],
    paddingTop: 10,
  },
  progresso: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  progressoTextos: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  faltam: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.body,
  },
  faltamCompleta: {
    color: colors.green[700],
  },
  contagem: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: colors.brand.primary,
  },
  barra: {
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.gray[200],
    overflow: 'hidden',
  },
  barraCheia: {
    height: '100%',
    backgroundColor: colors.brand.primary,
  },
  barraCompleta: {
    backgroundColor: colors.green[600],
  },
  aviso: {
    marginTop: 8,
    fontSize: 14,
    color: colors.green[700],
  },
  rolagem: {
    flex: 1,
  },
  rolagemConteudo: {
    padding: 8,
  },
  rodape: {
    padding: 12,
    gap: 10,
    backgroundColor: colors.background.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.default,
  },
  acoesSecundarias: {
    flexDirection: 'row',
    gap: 8,
  },
  botaoSecundario: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.blue[200],
    backgroundColor: colors.blue[50],
  },
  botaoSecundarioTexto: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.brand.primary,
  },
  botaoAdicionar: {
    minHeight: 56,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green[600],
  },
  botaoAdicionarDesativado: {
    backgroundColor: colors.gray[300],
  },
  botaoAdicionarTexto: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.white,
  },
  carrinho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 16,
    padding: 8,
  },
  carrinhoTotal: {
    color: colors.white,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  carrinhoBadge: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red[500],
  },
  carrinhoBadgeTexto: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
});
