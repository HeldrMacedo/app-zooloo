import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { BotaoCarrinho } from '@/components/aposta/BotaoCarrinho';
import GradeDezenas from '@/components/aposta/GradeDezenas';
import LoteDezenasModal from '@/components/aposta/LoteDezenasModal';
import SeletorModalidadeDezenas from '@/components/aposta/SeletorModalidadeDezenas';
import { Botao } from '@/components/ui/botao';
import { Screen } from '@/components/ui/screen';
import { useCarrinho } from '@/context/CarrinhoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { ApostaService } from '@/services/apostaService';
import type { ApostaItem, Modalidade } from '@/types/aposta';
import { limparValorDigitado } from '@/utils/bilheteHelpers';
import {
  JOGOS_DEZENAS,
  ajustarAModalidade,
  alternarDezena,
  gerarLote,
  sortearDezenas,
} from '@/utils/cartelaDezenas';
import { numberParam } from '@/utils/routeParams';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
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
  const styles = useStyles();
  const { cores } = useTema();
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
      headerRight: () => <BotaoCarrinho quantidade={itensQuantidade} total={totalCarrinho} />,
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
        <ActivityIndicator size="large" color={cores.texto} testID="loading-indicator" />
      </Screen>
    );
  }

  if (erro || !modalidade) {
    return (
      <Screen safe="withHeader" contentStyle={styles.centro}>
        <Text style={styles.mensagem}>{erro ?? 'Nenhuma modalidade ativa para este jogo.'}</Text>
        {erro ? (
          <Botao titulo="Tentar novamente" onPress={carregar} testID="retry-button" />
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen safe="withHeader" contentStyle={styles.tela}>
      <View style={styles.topo}>
        <SeletorModalidadeDezenas
          modalidades={modalidades}
          selecionadaId={modalidade.id}
          onSelecionar={selecionarModalidade}
        />

        <View style={styles.campoValor}>
          <Text style={styles.rotulo}>Valor da cartela</Text>
          <View style={styles.inputValorWrap}>
            <Text style={styles.prefixo}>R$</Text>
            <TextInput
              style={styles.inputValor}
              keyboardType="numeric"
              placeholder="0,00"
              placeholderTextColor={cores.textoApoio}
              value={valorStr}
              onChangeText={(t) => setValorStr(limparValorDigitado(t))}
              accessibilityLabel="Valor da cartela"
            />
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

      <ScrollView
        style={styles.rolagem}
        contentContainerStyle={styles.rolagemConteudo}
        keyboardShouldPersistTaps="handled"
      >
        <GradeDezenas grade={grade} marcadas={marcadas} limite={qtd} onAlternar={alternar} />
      </ScrollView>

      <View style={styles.rodape}>
        <View style={styles.acoesSecundarias}>
          <TouchableOpacity
            style={styles.botaoSecundario}
            accessibilityRole="button"
            onPress={() => {
              setAviso(null);
              setMarcadas(sortearDezenas(qtd, grade));
            }}
            testID="botao-surpresa"
          >
            <Ionicons name="shuffle" size={20} color={cores.link} />
            <Text style={styles.botaoSecundarioTexto}>Surpresa</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.botaoSecundario}
            accessibilityRole="button"
            onPress={() => setLoteAberto(true)}
            testID="botao-lote"
          >
            <Ionicons name="copy" size={20} color={cores.link} />
            <Text style={styles.botaoSecundarioTexto}>Lote</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.botaoSecundario}
            accessibilityRole="button"
            onPress={() => {
              setAviso(null);
              setMarcadas([]);
            }}
            testID="botao-limpar"
          >
            <Ionicons name="close-circle" size={20} color={cores.link} />
            <Text style={styles.botaoSecundarioTexto}>Limpar</Text>
          </TouchableOpacity>
        </View>
        <Botao
          titulo={completa && valor <= 0 ? 'Digite o valor da cartela' : 'Adicionar ao carrinho'}
          onPress={adicionar}
          disabled={!podeAdicionar}
          testID="botao-adicionar"
        />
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

const useStyles = criarEstilos((cores) => ({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  mensagem: { ...tipografia.texto, color: cores.texto, textAlign: 'center' },
  tela: { flex: 1 },
  topo: {
    paddingTop: 4,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  campoValor: { paddingHorizontal: 16, marginTop: 8 },
  rotulo: { ...tipografia.apoio, color: cores.textoApoio, marginBottom: 4 },
  inputValorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: cores.superficie,
  },
  prefixo: { ...tipografia.texto, color: cores.textoApoio, marginRight: 4 },
  inputValor: { flex: 1, fontFamily: fontFamily.forte, fontSize: 20, color: cores.texto },
  progresso: { paddingHorizontal: 16, paddingVertical: 12 },
  progressoTextos: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  faltam: { ...tipografia.rotulo, color: cores.texto },
  faltamCompleta: { color: cores.sucesso },
  contagem: { ...tipografia.rotulo, fontVariant: ['tabular-nums'], color: cores.texto },
  barra: { height: 6, borderRadius: 999, backgroundColor: cores.borda, overflow: 'hidden' },
  barraCheia: { height: '100%', backgroundColor: cores.botao },
  barraCompleta: { backgroundColor: cores.sucesso },
  aviso: { ...tipografia.apoio, marginTop: 8, color: cores.sucesso },
  rolagem: { flex: 1 },
  rolagemConteudo: { padding: 8 },
  rodape: { padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: cores.borda },
  acoesSecundarias: { flexDirection: 'row', gap: 8 },
  botaoSecundario: {
    flexGrow: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficieApoio,
  },
  botaoSecundarioTexto: { ...tipografia.rotulo, color: cores.link },
}));
