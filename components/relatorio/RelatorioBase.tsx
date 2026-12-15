import { colors } from '@/assets/styles/colors';
import { SeletorFaixaDatas } from '@/components/SeletorFaixaDatas';
import { Screen } from '@/components/ui/screen';
import { PrinterService } from '@/services/PrinterService';
import { RelatorioService, type FaixaRelatorio } from '@/services/relatorioService';
import type { ResumoCaixaResponse } from '@/types/relatorio';
import { formatarMoeda, intervaloDoPeriodo, type PeriodoBilhetes } from '@/utils/bilheteHelpers';
import { gerarLinhasRelatorio, rotuloPeriodo, type TipoRelatorio } from '@/utils/relatorioHelpers';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const PERIODOS: { valor: PeriodoBilhetes; rotulo: string }[] = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
];

type Props = {
  tipo: TipoRelatorio;
  children: (resumo: ResumoCaixaResponse) => ReactNode;
};

/** Filtro de período (padrão "hoje"), consulta, estados de carga/erro e impressão. */
export function RelatorioBase({ tipo, children }: Props) {
  const [periodo, setPeriodo] = useState<PeriodoBilhetes | FaixaRelatorio>('hoje');
  const [escolhendoFaixa, setEscolhendoFaixa] = useState(false);
  const faixa = typeof periodo === 'string' ? null : periodo;
  const [resumo, setResumo] = useState<ResumoCaixaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imprimindo, setImprimindo] = useState(false);
  // Descarta respostas de um período já superado.
  const requisicao = useRef(0);
  // Trava síncrona: dois toques antes do re-render não imprimem duas vezes.
  const imprimindoRef = useRef(false);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setLoading(true);
    setError(null);
    try {
      const r = await RelatorioService.resumo(periodo);
      if (id === requisicao.current) setResumo(r);
    } catch (e) {
      if (id === requisicao.current) {
        setResumo(null);
        setError(e instanceof Error ? e.message : 'Erro ao carregar o relatório.');
      }
    } finally {
      if (id === requisicao.current) setLoading(false);
    }
  }, [periodo]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const imprimir = async () => {
    if (!resumo || imprimindoRef.current) return;
    imprimindoRef.current = true;
    setImprimindo(true);
    try {
      const colunas = await PrinterService.colunasDoBackend();
      const r = await PrinterService.imprimir(gerarLinhasRelatorio(tipo, resumo, { colunas }));
      if (!r.ok) {
        Alert.alert('Impressão', r.mensagem);
      }
    } finally {
      imprimindoRef.current = false;
      setImprimindo(false);
    }
  };

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <View style={styles.chips}>
        {PERIODOS.map((p) => (
          <TouchableOpacity
            key={p.valor}
            style={[styles.chip, periodo === p.valor && styles.chipAtivo]}
            onPress={() => setPeriodo(p.valor)}
            accessibilityRole="button"
            accessibilityState={{ selected: periodo === p.valor }}
          >
            <Text style={[styles.chipText, periodo === p.valor && styles.chipTextAtivo]}>{p.rotulo}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.chip, faixa && styles.chipAtivo]}
          onPress={() => setEscolhendoFaixa(true)}
          accessibilityRole="button"
          accessibilityState={{ selected: !!faixa }}
        >
          <Text style={[styles.chipText, faixa && styles.chipTextAtivo]}>Período...</Text>
        </TouchableOpacity>
      </View>
      {escolhendoFaixa ? (
        <SeletorFaixaDatas
          hoje={intervaloDoPeriodo('hoje').dataFim}
          inicio={faixa?.data_inicio}
          fim={faixa?.data_fim}
          onAplicar={(data_inicio, data_fim) => {
            setPeriodo({ data_inicio, data_fim });
            setEscolhendoFaixa(false);
          }}
          onFechar={() => setEscolhendoFaixa(false)}
        />
      ) : null}

      {loading ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.red[500]} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retry}
            onPress={carregar}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text style={styles.retryText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : resumo ? (
        <>
          <ScrollView contentContainerStyle={styles.corpo}>
            <Text style={styles.periodo}>{rotuloPeriodo(resumo.data_inicio, resumo.data_fim)}</Text>
            {children(resumo)}
          </ScrollView>
          <TouchableOpacity
            style={[styles.botao, imprimindo && styles.desabilitado]}
            onPress={imprimir}
            disabled={imprimindo}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: imprimindo, busy: imprimindo }}
          >
            {imprimindo ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Ionicons name="print-outline" size={20} color={colors.white} />
            )}
            <Text style={styles.botaoTexto}>Imprimir</Text>
          </TouchableOpacity>
        </>
      ) : null}
    </Screen>
  );
}

/** Linha "rótulo ... valor" das telas de relatório. */
export function LinhaValor({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  /** `null` = o backend não devolveu o valor: mostra "—". */
  valor: number | null;
  destaque?: boolean;
}) {
  return (
    <View style={styles.linha}>
      <Text style={[styles.linhaRotulo, destaque && styles.destaque]}>{rotulo}</Text>
      <Text style={[styles.linhaValor, destaque && styles.destaque]}>{valor === null ? '—' : formatarMoeda(valor)}</Text>
    </View>
  );
}

export const relatorioStyles = StyleSheet.create({
  secao: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', color: colors.gray[500], marginTop: 16 },
});

const styles = StyleSheet.create({
  content: { padding: 16, backgroundColor: colors.gray[50] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.gray[200],
  },
  chipAtivo: { backgroundColor: colors.blue[600] },
  chipText: { fontSize: 14, color: colors.gray[700] },
  chipTextAtivo: { color: colors.white, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorText: { fontSize: 15, color: colors.gray[700], textAlign: 'center' },
  retry: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.blue[600] },
  retryText: { color: colors.white, fontWeight: '600' },
  corpo: { paddingBottom: 16 },
  periodo: { fontSize: 14, color: colors.gray[500], marginBottom: 8 },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.gray[200],
  },
  linhaRotulo: { flex: 1, fontSize: 16, color: colors.gray[800] },
  linhaValor: { fontSize: 16, color: colors.gray[900], fontVariant: ['tabular-nums'] },
  destaque: { fontWeight: '700' },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  desabilitado: { opacity: 0.6 },
});
