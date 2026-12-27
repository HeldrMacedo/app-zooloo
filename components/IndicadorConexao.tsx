import { colors } from '@/assets/styles/colors';
import { verificarConexao } from '@/services/appVersao';
import { SituacaoConexao, esperaAteConsultar, useConectividade } from '@/services/conectividade';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/** Sem nenhuma chamada por este tempo, a home consulta o servidor. */
export const INTERVALO_CONEXAO_MS = 60_000;

export const ROTULO_CONEXAO: Record<SituacaoConexao, string> = {
  desconhecida: 'Verificando conexão',
  conectado: 'Conectado',
  'sem-conexao': 'Sem conexão',
  indisponivel: 'Servidor indisponível',
};

const COR: Record<SituacaoConexao, string> = {
  desconhecida: colors.gray[400],
  conectado: colors.green[600],
  'sem-conexao': colors.danger.DEFAULT,
  indisponivel: colors.danger.DEFAULT,
};

const doisDigitos = (n: number) => String(n).padStart(2, '0');

function hora(ms: number): string {
  const d = new Date(ms);
  return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
}

/** Aviso da home; só informa, nunca bloqueia a venda (ADR-001). Consulta com a home focada e o app ativo. */
export function IndicadorConexao() {
  const { situacao, ultimaResposta } = useConectividade();

  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let ciclo = 0;

      const parar = () => {
        ciclo++;
        clearTimeout(timer);
      };
      const agendar = () => {
        parar();
        const meu = ciclo;
        timer = setTimeout(async () => {
          // Outra chamada pode ter saído enquanto o timer corria.
          if (esperaAteConsultar(INTERVALO_CONEXAO_MS) === 0) await verificarConexao();
          if (meu === ciclo) agendar();
        }, esperaAteConsultar(INTERVALO_CONEXAO_MS));
      };

      if (AppState.currentState === 'active') agendar();
      const sub = AppState.addEventListener('change', (estado) => (estado === 'active' ? agendar() : parar()));
      return () => {
        parar();
        sub.remove();
      };
    }, []),
  );

  return (
    <TouchableOpacity
      testID="indicador-conexao"
      accessibilityRole="button"
      accessibilityHint="Abre o diagnóstico"
      style={styles.linha}
      hitSlop={8}
      onPress={() => router.push('/conta/diagnostico')}
    >
      <View style={[styles.ponto, { backgroundColor: COR[situacao] }]} />
      <Text style={styles.texto}>
        {situacao === 'conectado' && ultimaResposta !== null
          ? `${ROTULO_CONEXAO.conectado} · ${hora(ultimaResposta)}`
          : ROTULO_CONEXAO[situacao]}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20, alignSelf: 'flex-start' },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  texto: { fontSize: 14, color: colors.gray[600] },
});
