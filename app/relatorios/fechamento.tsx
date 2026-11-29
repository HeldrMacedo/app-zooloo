import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { PrinterService } from '@/services/PrinterService';
import { RelatorioService } from '@/services/relatorioService';
import type { FechamentoDiaResponse } from '@/types/relatorio';
import { formatarDataBR } from '@/utils/datasSorteio';
import { gerarLinhasRelatorio } from '@/utils/relatorioHelpers';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const mensagemErro = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

/** "2026-11-29 18:05:33" -> "18:05". */
const horaDe = (valor: string | null) => /\d{2}:\d{2}/.exec(valor ?? '')?.[0] ?? '';

export default function FechamentoScreen() {
  const [situacao, setSituacao] = useState<FechamentoDiaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const requisicao = useRef(0);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setLoading(true);
    setError(null);
    try {
      const r = await RelatorioService.situacaoFechamento();
      if (id === requisicao.current) setSituacao(r);
    } catch (e) {
      if (id === requisicao.current) setError(mensagemErro(e, 'Erro ao consultar o dia.'));
    } finally {
      if (id === requisicao.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const imprimir = async (f: FechamentoDiaResponse) => {
    if (!f.resumo) return;
    const ok = await PrinterService.printReceipt(
      gerarLinhasRelatorio('fechamento', f.resumo, { fechadoEm: f.fechado_em }),
    );
    if (!ok) {
      Alert.alert('Impressão', 'Não foi possível imprimir. Verifique a impressora em Ajustes.');
    }
  };

  // `fechar` é idempotente: serve tanto para fechar quanto para buscar o resumo de um dia já fechado.
  const executar = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      const f = await RelatorioService.fecharDia();
      setSituacao(f);
      await imprimir(f);
    } catch (e) {
      Alert.alert('Fechamento do dia', mensagemErro(e, 'Não foi possível fechar o dia.'));
    } finally {
      setOcupado(false);
    }
  };

  const confirmarFechamento = () =>
    Alert.alert(
      'Fechar o dia?',
      'Depois de fechar, você não poderá registrar novas vendas até amanhã.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Fechar dia', style: 'destructive', onPress: executar },
      ],
    );

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      {loading ? (
        <View style={styles.center} testID="loading-indicator">
          <ActivityIndicator size="large" color={colors.blue[600]} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={colors.red[500]} />
          <Text style={styles.texto}>{error}</Text>
          <TouchableOpacity style={styles.botao} onPress={carregar} activeOpacity={0.85}>
            <Text style={styles.botaoTexto}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : situacao ? (
        <View style={styles.center}>
          <Ionicons
            name={situacao.fechado ? 'lock-closed-outline' : 'lock-open-outline'}
            size={48}
            color={situacao.fechado ? colors.red[500] : colors.green[600]}
          />
          <Text style={styles.titulo}>
            {situacao.fechado
              ? `Dia ${formatarDataBR(situacao.data)} fechado às ${horaDe(situacao.fechado_em)}`
              : `Dia ${formatarDataBR(situacao.data)} aberto`}
          </Text>
          <Text style={styles.texto}>
            {situacao.fechado
              ? 'Novas vendas só a partir do próximo dia.'
              : 'Fechar o dia encerra as vendas de hoje e imprime o comprovante.'}
          </Text>

          <TouchableOpacity
            style={[styles.botao, ocupado && styles.desabilitado]}
            onPress={situacao.fechado ? executar : confirmarFechamento}
            disabled={ocupado}
            activeOpacity={0.85}
          >
            {ocupado ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Ionicons name="print-outline" size={20} color={colors.white} />
            )}
            <Text style={styles.botaoTexto}>
              {situacao.fechado ? 'Imprimir comprovante' : 'Fechar dia'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, backgroundColor: colors.gray[50] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  titulo: { fontSize: 20, fontWeight: '700', color: colors.gray[900], textAlign: 'center' },
  texto: { fontSize: 15, color: colors.gray[600], textAlign: 'center' },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  desabilitado: { opacity: 0.6 },
});
