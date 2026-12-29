import { colors } from '@/assets/styles/colors';
import { confirmar as perguntar } from '@/components/aposta/confirmar';
import { Screen } from '@/components/ui/screen';
import { ColetaService } from '@/services/coletaService';
import {
  assinaturaLancamento,
  AVISO_TALVEZ_GRAVADO,
  chaveDaTentativa,
  liberarChaves,
  liberarRecusadas,
  podeTerSidoGravado,
} from '@/services/coletaChaves';
import { imprimirPrimeirasVias, registrarPendentes } from '@/services/coletaRecibos';
import type { SaldoPonto, TipoLancamento } from '@/types/coleta';
import { avisoTipoContrario, parseValor, rotuloTipo } from '@/utils/coletaHelpers';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { numberParam } from '@/utils/routeParams';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const TIPOS: TipoLancamento[] = ['coleta', 'pagamento'];

/**
 * Da URL vem só o id. Nome e tipo sugerido saem da carteira do coletor: um link não consegue
 * mostrar um ponto e lançar em outro.
 */
export default function LancamentoScreen() {
  const params = useLocalSearchParams<{ vendedor_id?: string }>();
  const vendedorId = numberParam(params.vendedor_id, 0);
  const [ponto, setPonto] = useState<SaldoPonto | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const requisicao = useRef(0);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setPonto(null);
    setErro(null);
    try {
      const { pontos } = await ColetaService.saldos();
      if (id !== requisicao.current) return;
      const achado = pontos.find((p) => p.vendedor_id === vendedorId);
      if (achado) setPonto(achado);
      else setErro('Ponto não encontrado na sua carteira.');
    } catch (e) {
      if (id === requisicao.current) setErro(e instanceof Error ? e.message : 'Erro ao carregar o ponto.');
    }
  }, [vendedorId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // O id é conferido de novo: ao trocar de ponto, o anterior não aparece nem por um instante.
  if (ponto?.vendedor_id === vendedorId) return <FormLancamento key={vendedorId} ponto={ponto} />;

  return (
    <Screen safe="withHeader" contentStyle={[styles.content, styles.centro]}>
      {erro ? (
        <>
          <Text style={styles.erro}>{erro}</Text>
          <TouchableOpacity style={styles.botao} onPress={carregar} accessibilityRole="button">
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </>
      ) : (
        <ActivityIndicator size="large" color={colors.blue[600]} testID="loading-indicator" />
      )}
    </Screen>
  );
}

function FormLancamento({ ponto }: { ponto: SaldoPonto }) {
  const { vendedor_id: vendedorId, nome, tipo_sugerido: sugerido } = ponto;

  const [tipo, setTipo] = useState<TipoLancamento>(sugerido ?? 'coleta');
  const [valorTexto, setValorTexto] = useState('');
  const [observacao, setObservacao] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const valorLido = parseValor(valorTexto);
  // Trava síncrona, do primeiro toque até o fim (ou até desistir): um diálogo e um lançamento só.
  const ocupadoRef = useRef(false);
  // A resposta pode chegar depois de sair ou trocar de ponto: aí não há mais esta tela para fechar.
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  const fechar = () => {
    if (montado.current) router.back();
  };
  const lancar = async (valor: number) => {
    setOcupado(true);
    const voltar = [{ text: 'OK', onPress: fechar }];
    try {
      const obs = observacao.trim();
      let recibo;
      const chave = await chaveDaTentativa(assinaturaLancamento(vendedorId, tipo, valor));
      try {
        const r = await ColetaService.lancar([
          { chave, vendedor_id: vendedorId, tipo, valor, ...(obs ? { observacao: obs } : {}) },
        ]);
        recibo = r?.lancamentos?.[0];
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Não foi possível lançar.';
        if (podeTerSidoGravado(e)) {
          // Mantém a chave: tentar de novo com o mesmo ponto, tipo e valor não duplica.
          Alert.alert('Lançamento', `${msg}\n\n${AVISO_TALVEZ_GRAVADO}`);
        } else {
          // Recusado pelo servidor: a próxima tentativa é um lançamento novo.
          await liberarRecusadas([chave], msg);
          Alert.alert('Lançamento', msg);
        }
        return;
      }
      if (recibo) await registrarPendentes([recibo]); // antes de soltar a chave: o app pode morrer aqui
      await liberarChaves([chave]);
      // Gravado: um toque enquanto a tela fecha não pode virar outro lançamento.
      setValorTexto('');

      if (!recibo) {
        Alert.alert('Lançamento registrado', 'O servidor não devolveu o recibo. Confira e reimprima em Lançamentos do dia.', voltar);
        return;
      }
      const [impressao] = await imprimirPrimeirasVias([recibo]);
      const avisos = [
        ...(recibo.repetido ? ['Este lançamento já estava registrado; nada foi gravado de novo.'] : []),
        ...(impressao.ok ? [] : [`O recibo não foi impresso. ${impressao.mensagem}\n\nReimprima em Lançamentos do dia.`]),
      ];
      if (avisos.length === 0) {
        fechar();
      } else {
        Alert.alert(recibo.repetido ? 'Já registrado' : 'Lançamento registrado', avisos.join('\n\n'), voltar);
      }
    } finally {
      setOcupado(false);
    }
  };

  const lancarSeConfirmar = async () => {
    const valor = parseValor(valorTexto);
    if (valor === null) {
      Alert.alert('Valor inválido', 'Informe um valor maior que zero, com até duas casas (ex.: 10,50).');
      return;
    }
    const aviso = avisoTipoContrario(sugerido, tipo);
    if (aviso && !(await perguntar('Confirmação', aviso, 'Confirmar', 'Cancelar'))) return;
    await lancar(valor);
  };

  const confirmar = async () => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    try {
      await lancarSeConfirmar();
    } finally {
      ocupadoRef.current = false;
    }
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <Text style={styles.ponto}>{nome}</Text>

          <View style={styles.tipos}>
            {TIPOS.map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setTipo(t)}
                style={[styles.tipo, tipo === t && styles.tipoAtivo]}
                accessibilityRole="button"
                accessibilityState={{ selected: tipo === t }}
              >
                <Text style={[styles.tipoTexto, tipo === t && styles.tipoTextoAtivo]}>{rotuloTipo(t)}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.rotulo}>Valor (R$)</Text>
          <TextInput
            style={styles.input}
            value={valorTexto}
            onChangeText={setValorTexto}
            placeholder="0,00"
            keyboardType="decimal-pad"
            accessibilityLabel="Valor"
          />
          {valorLido !== null ? <Text style={styles.valorLido}>{`Valor: ${formatarMoeda(valorLido)}`}</Text> : null}

          <Text style={styles.rotulo}>Observação</Text>
          <TextInput
            style={[styles.input, styles.inputObs]}
            value={observacao}
            onChangeText={setObservacao}
            placeholder="Observação (opcional)"
            accessibilityLabel="Observação"
            maxLength={200}
            multiline
          />

          <TouchableOpacity
            style={[styles.botao, ocupado && styles.desabilitado]}
            onPress={confirmar}
            disabled={ocupado}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: ocupado, busy: ocupado }}
          >
            {ocupado ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Ionicons name="print-outline" size={20} color={colors.white} />
            )}
            <Text style={styles.botaoTexto}>Lançar</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, backgroundColor: colors.gray[50] },
  centro: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  erro: { fontSize: 15, color: colors.gray[600], textAlign: 'center' },
  flex: { flex: 1 },
  form: { padding: 16, gap: 8 },
  ponto: { fontSize: 20, fontWeight: '700', color: colors.gray[900], marginBottom: 8 },
  tipos: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  tipo: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.gray[200],
  },
  tipoAtivo: { backgroundColor: colors.blue[600] },
  tipoTexto: { fontSize: 16, color: colors.gray[700] },
  tipoTextoAtivo: { color: colors.white, fontWeight: '700' },
  rotulo: { fontSize: 14, color: colors.gray[600] },
  valorLido: { fontSize: 14, fontWeight: '600', color: colors.blue[700] },
  input: {
    color: colors.text.body,
    borderWidth: 1,
    borderColor: colors.gray[300],
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 18,
    backgroundColor: colors.white,
  },
  inputObs: { minHeight: 64, fontSize: 15, textAlignVertical: 'top' },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  desabilitado: { opacity: 0.6 },
});
