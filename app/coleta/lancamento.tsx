import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { confirmar as perguntar } from '@/components/aposta/confirmar';
import { Botao } from '@/components/ui/botao';
import { Campo } from '@/components/ui/campo';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Icone } from '@/components/ui/icone';
import { Opcao } from '@/components/ui/opcao';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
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
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';

const TIPOS: TipoLancamento[] = ['coleta', 'pagamento'];

/**
 * Da URL vem só o id. Nome e tipo sugerido saem da carteira do coletor: um link não consegue
 * mostrar um ponto e lançar em outro.
 */
export default function LancamentoScreen() {
  const styles = useStyles();
  const { cores } = useTema();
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
        <ErroComRepetir mensagem={erro} onRepetir={carregar} />
      ) : (
        <ActivityIndicator size="large" color={cores.texto} testID="loading-indicator" />
      )}
    </Screen>
  );
}

function FormLancamento({ ponto }: { ponto: SaldoPonto }) {
  const styles = useStyles();
  const { cores } = useTema();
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
              <Opcao key={t} esticada titulo={rotuloTipo(t)} selecionada={tipo === t} onPress={() => setTipo(t)} />
            ))}
          </View>

          <Campo
            rotulo="Valor (R$)"
            style={styles.valor}
            value={valorTexto}
            onChangeText={setValorTexto}
            placeholder="0,00"
            keyboardType="decimal-pad"
            accessibilityLabel="Valor"
          />
          {valorLido !== null ? <Text style={styles.valorLido}>{`Valor: ${formatarMoeda(valorLido)}`}</Text> : null}

          <Campo
            rotulo="Observação"
            style={styles.observacao}
            value={observacao}
            onChangeText={setObservacao}
            placeholder="Observação (opcional)"
            accessibilityLabel="Observação"
            maxLength={200}
            multiline
          />

          <Botao
            titulo="Lançar"
            onPress={confirmar}
            carregando={ocupado}
            icone={<Icone nome="imprimir" tamanho={22} cor={cores.botaoTexto} />}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  content: { flex: 1 },
  centro: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  flex: { flex: 1 },
  form: { padding: 16, gap: 16 },
  ponto: { ...tipografia.secao, color: cores.texto },
  tipos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  valor: { fontFamily: fontFamily.forte, fontSize: 24, fontVariant: ['tabular-nums'], textAlign: 'right' },
  valorLido: { ...tipografia.rotulo, fontVariant: ['tabular-nums'], textAlign: 'right', color: cores.link },
  observacao: { minHeight: 88, paddingVertical: 12, textAlignVertical: 'top' },
}));
