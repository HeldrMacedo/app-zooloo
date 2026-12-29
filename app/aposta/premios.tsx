import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Campo } from '@/components/ui/campo';
import { Screen } from '@/components/ui/screen';
import { useCarrinho } from '@/context/CarrinhoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import type { PremiosRouteParams } from '@/types/aposta';
import { calcularTotalAposta } from '@/utils/apostaHelpers';
import { limparValorDigitado } from '@/utils/bilheteHelpers';
import { regraDaModalidade } from '@/utils/palpiteRegras';
import { jsonArrayParam, numberParam, stringParam } from '@/utils/routeParams';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const NUMEROS_PREMIO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

interface IntervaloAdicionado {
  id: string;
  minPremio: number;
  maxPremio: number;
  valorDecimal: number;
  total: number;
  rateado: boolean;
}

export default function PremiosScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const params = useLocalSearchParams<PremiosRouteParams>();
  const { adicionarItens } = useCarrinho();

  const modalidadeId = numberParam(params.modalidadeId, 2);
  const modalidadeNome = stringParam(params.modalidadeNome, 'MILHAR');
  const modalidadeSigla = stringParam(params.modalidadeSigla, 'M');
  const digitos = numberParam(params.digitos, 4);
  const qtdColocacao = numberParam(params.qtdColocacao, 1);
  const filtroBanca = numberParam(params.filtroBanca, 1);
  // Instantâneo: o backend sorteia `qtd_premios` milhares; a colocação vai de 1 até ela.
  const qtdPremios = numberParam(params.qtdPremios, 0);
  const numerosPremio = qtdPremios > 0 ? NUMEROS_PREMIO.filter((n) => n <= qtdPremios) : NUMEROS_PREMIO;
  const ultimoPremio = numerosPremio[numerosPremio.length - 1];
  // jsonArrayParam nunca lanca: param malformado vira [] e cai no estado de erro.
  const palpites = jsonArrayParam(params.palpites);

  // Duque/terno: as colocações são fixas do jogo (DG1/5 = 1º ao 5º) e não multiplicam o valor.
  const janela = regraDaModalidade({
    sigla: modalidadeSigla,
    digitos,
    qtd_colocacao_premio: qtdColocacao,
  }).janela;

  const [listaIntervalos, setListaIntervalos] = useState<IntervaloAdicionado[]>([]);
  const selecaoInicial = () =>
    janela ? NUMEROS_PREMIO.filter((n) => n >= janela.inicial && n <= janela.final) : [1];
  const [premiosSelecionados, setPremiosSelecionados] = useState<number[]>(selecaoInicial);
  const [rateado, setRateado] = useState(false);
  const [valorStr, setValorStr] = useState('');

  const valorDecimal = Number(valorStr.replace(',', '.')) || 0;

  const handlePressPremio = (num: number) => {
    let novos = [...premiosSelecionados];
    if (novos.includes(num)) {
      novos = novos.filter((n) => n !== num);
    } else {
      novos.push(num);
    }

    if (novos.length === 0) novos = [1];

    novos.sort((a, b) => a - b);

    const min = novos[0];
    const max = novos[novos.length - 1];

    const arrayContiguo = [];
    for (let i = min; i <= max; i++) {
      arrayContiguo.push(i);
    }

    setPremiosSelecionados(arrayContiguo);
  };

  const minPremio = premiosSelecionados[0];
  const maxPremio = premiosSelecionados[premiosSelecionados.length - 1];

  const totalOpcaoAtual = useMemo(() => {
    const subTotal = janela
      ? calcularTotalAposta(valorDecimal, 1, 1, false)
      : calcularTotalAposta(valorDecimal, minPremio, maxPremio, rateado);
    return subTotal * palpites.length;
  }, [janela, valorDecimal, minPremio, maxPremio, rateado, palpites.length]);

  const totalGeral = useMemo(() => {
    if (listaIntervalos.length > 0) {
      return listaIntervalos.reduce((acc, curr) => acc + curr.total, 0);
    }
    return totalOpcaoAtual;
  }, [listaIntervalos, totalOpcaoAtual]);

  const handleAdicionarIntervalo = () => {
    if (valorDecimal <= 0) {
      Alert.alert('Valor inválido', 'Digite um valor maior que zero.');
      return;
    }
    const novoIntervalo: IntervaloAdicionado = {
      id: Math.random().toString(36).substring(2, 9),
      minPremio,
      maxPremio,
      valorDecimal,
      total: totalOpcaoAtual,
      rateado,
    };
    setListaIntervalos([...listaIntervalos, novoIntervalo]);
    setValorStr('');
  };

  const removerIntervalo = (id: string) => {
    setListaIntervalos(listaIntervalos.filter((i) => i.id !== id));
  };

  // Recomeça o palpite em edição; o carrinho não muda.
  const resetar = () => {
    setListaIntervalos([]);
    setPremiosSelecionados(selecaoInicial());
    setRateado(false);
    setValorStr('');
  };

  const handleAdicionar = () => {
    let intervalos = [...listaIntervalos];

    if (intervalos.length === 0) {
      if (valorDecimal <= 0) {
        Alert.alert('Intervalo obrigatório', 'Adicione pelo menos um intervalo válido.');
        return;
      }
      intervalos = [
        {
          id: 'temp',
          minPremio,
          maxPremio,
          valorDecimal,
          total: totalOpcaoAtual,
          rateado,
        },
      ];
    }

    try {
      // Todos os intervalos ou nenhum: o carrinho checa o limite de 150 no lote inteiro.
      adicionarItens(
        intervalos.map((intervalo) => ({
          filtro_banca: filtroBanca,
          modalidade: {
            id: modalidadeId,
            nome: modalidadeNome,
            sigla: modalidadeSigla,
            digitos,
            qtd_colocacao_premio: qtdColocacao,
            filtro_banca: filtroBanca,
            ...(qtdPremios > 0 ? { qtd_premios: qtdPremios } : {}),
          },
          palpites,
          colocacao_inicial: intervalo.minPremio,
          colocacao_final: intervalo.maxPremio,
          valor_palpite: intervalo.valorDecimal,
          total_item: intervalo.total,
          bitT_rateado: intervalo.rateado,
        })),
      );

      // dismissAll() ja volta para modalidades (primeira rota do stack);
      // um push aqui empilhava uma segunda copia identica da mesma tela.
      router.dismissAll();
    } catch (e: any) {
      Alert.alert('Não foi possível adicionar', e.message);
    }
  };

  const canAddInterval = valorDecimal > 0;
  const canAddToCart = listaIntervalos.length > 0 || valorDecimal > 0;

  // Sem palpites nao ha aposta a precificar: param ausente ou malformado.
  if (palpites.length === 0) {
    return (
      <Screen safe="withHeader">
        <View style={styles.emptyState} testID="premios-sem-palpites">
          <Ionicons name="alert-circle" size={48} color={cores.erro} />
          <Text style={styles.emptyTitle}>Nenhum palpite recebido</Text>
          <Text style={styles.emptyText}>
            Volte e selecione os palpites novamente para continuar.
          </Text>
          <Botao titulo="Voltar" onPress={() => router.back()} testID="premios-voltar-button" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen safe="withHeader">
      <KeyboardAvoidingView
        // No Android quem encolhe a tela é o Screen; aqui compensaria duas vezes.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.palpitesBlock}>
            <Text style={styles.mutedLabel}>Palpites ({modalidadeNome}):</Text>
            <Text style={styles.palpitesValue}>{palpites.join(', ')}</Text>
          </View>

          <View style={styles.premiosBlock}>
            {janela ? (
              <Text style={styles.rangeHint} testID="janela-fixa">
                Vale do {janela.inicial}º ao {janela.final}º prêmio (fixo da modalidade).
              </Text>
            ) : (
              <>
                <Text style={styles.sectionTitle}>Selecione os Prêmios (1º ao {ultimoPremio}º): </Text>
                <View style={styles.premiosGrid}>
                  {numerosPremio.map((num) => {
                    const selecionado = premiosSelecionados.includes(num);
                    return (
                      <TouchableOpacity
                        key={num}
                        testID={`premio-${num}`}
                        onPress={() => handlePressPremio(num)}
                        accessibilityRole="checkbox"
                        accessibilityLabel={`${num}º prêmio`}
                        accessibilityState={{ checked: selecionado }}
                        style={[styles.premioCasa, selecionado && styles.premioSelected]}
                      >
                        <Text style={[styles.premioNumber, selecionado && styles.premioNumberSelected]}>{num}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={styles.rangeHint}>
                  Do {minPremio}º ao {maxPremio}º prêmio.
                </Text>
              </>
            )}
          </View>

          <View style={styles.card}>
            {!janela && (
              <View style={styles.modoRow}>
                <Text style={styles.sectionTitleNoMargin}>Modo de Valor</Text>
                <View style={styles.switchRow}>
                  <Text style={[styles.switchLabel, !rateado && styles.switchLabelActive]}>
                    Por Cada
                  </Text>
                  <Switch
                    value={rateado}
                    onValueChange={setRateado}
                    trackColor={{ false: cores.bordaCampo, true: cores.botao }}
                    thumbColor={rateado ? cores.botaoTexto : cores.branco}
                    accessibilityLabel="Rateado"
                  />
                  <Text style={[styles.switchLabel, rateado && styles.switchLabelActive]}>
                    Rateado
                  </Text>
                </View>
              </View>
            )}

            <Campo
              rotulo="Valor da Aposta (R$):"
              style={styles.valorInput}
              keyboardType="numeric"
              value={valorStr}
              onChangeText={(t) => setValorStr(limparValorDigitado(t))}
              testID="valor-input"
              placeholder="0,00"
            />

            <Botao
              variante="suave"
              titulo="Adicionar Intervalo"
              onPress={handleAdicionarIntervalo}
              disabled={!canAddInterval}
            />
          </View>

          {listaIntervalos.length > 0 && (
            <View style={styles.listaBlock}>
              <View style={styles.listaHeader}>
                <Text style={styles.sectionTitleNoMargin}>Intervalos Adicionados:</Text>
                <Pressable
                  onPress={resetar}
                  style={styles.resetButton}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Resetar intervalos e valores"
                >
                  <Text style={styles.resetLabel}>Resetar</Text>
                  <Ionicons name="sync" size={24} color={cores.link} />
                </Pressable>
              </View>
              {listaIntervalos.map((item) => (
                <View key={item.id} style={styles.intervaloCard}>
                  <View style={styles.intervaloInfo}>
                    <Text style={styles.intervaloTitle} numberOfLines={2}>
                      {item.minPremio}º ao {item.maxPremio}º{' '}
                      <Text style={styles.intervaloMeta}>
                        • {item.rateado ? 'Rateado' : 'Por Cada'}
                      </Text>
                    </Text>
                    <Text style={styles.intervaloValor}>
                      Valor: R$ {item.valorDecimal.toFixed(2).replace('.', ',')}
                    </Text>
                  </View>
                  <View style={styles.intervaloRight}>
                    <TouchableOpacity
                      onPress={() => removerIntervalo(item.id)}
                      style={styles.trashButton}
                      accessibilityRole="button"
                      accessibilityLabel={`Remover intervalo do ${item.minPremio}º ao ${item.maxPremio}º`}
                    >
                      <Ionicons name="trash" size={22} color={cores.erro} />
                    </TouchableOpacity>
                    <Text style={styles.intervaloTotal}>
                      R$ {item.total.toFixed(2).replace('.', ',')}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total Estimado:</Text>
            <Text style={styles.totalValue}>
              R$ {totalGeral.toFixed(2).replace('.', ',')}
            </Text>
          </View>

          <Botao
            testID="adicionar-carrinho"
            titulo="Adicionar ao Carrinho"
            onPress={handleAdicionar}
            disabled={!canAddToCart}
            icone={
              <Ionicons name="cart" size={24} color={canAddToCart ? cores.botaoTexto : cores.botaoDesativadoTexto} />
            }
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTitle: { ...tipografia.secao, color: cores.texto, marginTop: 12, textAlign: 'center' },
  emptyText: { ...tipografia.texto, color: cores.textoApoio, textAlign: 'center', marginTop: 8, marginBottom: 24 },
  flex: { flex: 1 },
  scrollContent: { padding: 16, flexGrow: 1, paddingBottom: 32, gap: 20 },
  palpitesBlock: { gap: 4 },
  mutedLabel: { ...tipografia.apoio, color: cores.textoApoio },
  palpitesValue: { ...tipografia.rotulo, fontSize: 18, lineHeight: 26, letterSpacing: 2, color: cores.texto },
  premiosBlock: { gap: 8 },
  sectionTitle: { ...tipografia.rotulo, color: cores.texto, marginBottom: 4 },
  sectionTitleNoMargin: { ...tipografia.rotulo, color: cores.texto },
  premiosGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  premioCasa: {
    width: '18%',
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  premioSelected: { backgroundColor: cores.botao, borderColor: cores.botao },
  premioNumber: { fontFamily: fontFamily.texto, fontSize: 18, lineHeight: 24, color: cores.texto },
  premioNumberSelected: { fontFamily: fontFamily.forte, color: cores.botaoTexto },
  rangeHint: { ...tipografia.apoio, color: cores.textoApoio, textAlign: 'center' },
  card: {
    backgroundColor: cores.superficie,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    gap: 16,
  },
  modoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    // Em tela estreita / fonte grande o switchRow desce para a linha de baixo
    // em vez de estourar a largura do card.
    flexWrap: 'wrap',
    gap: 8,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchLabel: { ...tipografia.apoio, color: cores.textoApoio },
  switchLabelActive: { fontFamily: fontFamily.forte, color: cores.texto },
  valorInput: { minHeight: 60, fontFamily: fontFamily.forte, fontSize: 24 },
  listaBlock: { gap: 8 },
  listaHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resetButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  resetLabel: { ...tipografia.rotulo, color: cores.link },
  intervaloCard: {
    backgroundColor: cores.superficie,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.borda,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  intervaloInfo: { flex: 1, marginRight: 12 },
  intervaloTitle: { ...tipografia.rotulo, color: cores.texto },
  intervaloMeta: { fontFamily: fontFamily.texto, color: cores.textoApoio },
  intervaloValor: { ...tipografia.apoio, color: cores.textoApoio, marginTop: 4 },
  intervaloRight: { alignItems: 'flex-end' },
  trashButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  intervaloTotal: { ...tipografia.rotulo, fontVariant: ['tabular-nums'], color: cores.texto, marginRight: 8 },
  totalBox: {
    backgroundColor: cores.marca,
    padding: 16,
    borderRadius: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  totalLabel: { ...tipografia.rotulo, flexShrink: 1, color: cores.branco },
  totalValue: { ...tipografia.valor, flexShrink: 1, textAlign: 'right', color: cores.destaque },
}));
