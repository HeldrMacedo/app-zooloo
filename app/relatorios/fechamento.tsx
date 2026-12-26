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

/** Agora no relógio do aparelho, "AAAA-MM-DD HH:MM:SS" (só para a linha "Reimpresso em"). */
const agoraLocal = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

export default function FechamentoScreen() {
  const [situacao, setSituacao] = useState<FechamentoDiaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const requisicao = useRef(0);
  // Trava síncrona: dois toques antes do re-render não fecham/imprimem duas vezes.
  const ocupadoRef = useRef(false);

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

  const comTrava = async (acao: () => Promise<void>) => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setOcupado(true);
    try {
      await acao();
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  };

  const imprimir = async (f: FechamentoDiaResponse, reimpressao: boolean) => {
    if (!f.resumo) {
      Alert.alert('Impressão', 'O servidor não devolveu o resumo do fechamento. Tente reimprimir.');
      return;
    }
    const colunas = await PrinterService.colunasDoBackend();
    const r = await PrinterService.imprimir(
      gerarLinhasRelatorio('fechamento', f.resumo, {
        fechadoEm: f.fechado_em,
        reimpressaoEm: reimpressao ? agoraLocal() : undefined,
        colunas,
      }),
    );
    if (!r.ok) {
      Alert.alert('Impressão', r.mensagem);
    }
  };

  // Fecha o dia que o usuário viu na tela; se o servidor já virou o dia, ele recusa sem fechar.
  const fechar = (dia: string) =>
    comTrava(async () => {
      try {
        const f = await RelatorioService.fecharDia(dia);
        setSituacao(f);
        if (f.ja_fechado) {
          Alert.alert('Fechamento do dia', 'O dia já estava fechado (por outro aparelho). Imprimindo o comprovante.');
        }
        await imprimir(f, f.ja_fechado);
      } catch (e) {
        Alert.alert('Fechamento do dia', mensagemErro(e, 'Não foi possível fechar o dia.'));
        // O fechamento pode ter sido gravado antes do erro: relê a situação real.
        carregar();
      }
    });

  // Reimpressão só lê (`situacao`); nunca chama `fechar`, que fecharia o dia seguinte.
  const reimprimir = (dia: string) =>
    comTrava(async () => {
      try {
        const s = await RelatorioService.situacaoFechamento();
        setSituacao(s);
        if (!s.fechado || s.data !== dia) {
          Alert.alert(
            'Fechamento do dia',
            s.data === dia
              ? `O dia ${formatarDataBR(dia)} foi reaberto pela banca. Feche de novo para imprimir o comprovante.`
              : `O dia mudou: agora é ${formatarDataBR(s.data)}. Confira a situação antes de continuar.`,
          );
          return;
        }
        await imprimir(s, true);
      } catch (e) {
        Alert.alert('Fechamento do dia', mensagemErro(e, 'Não foi possível buscar o comprovante.'));
      }
    });

  const confirmarFechamento = (dia: string) =>
    Alert.alert(
      'Fechar o dia?',
      `Depois de fechar ${formatarDataBR(dia)}, você não poderá registrar novas vendas até amanhã.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Fechar dia', style: 'destructive', onPress: () => fechar(dia) },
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
          <TouchableOpacity
            style={styles.botao}
            onPress={carregar}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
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
            onPress={() =>
              situacao.fechado ? reimprimir(situacao.data) : confirmarFechamento(situacao.data)
            }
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
