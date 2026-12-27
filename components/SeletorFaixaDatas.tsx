import { colors } from '@/assets/styles/colors';
import { validarFaixa } from '@/utils/bilheteHelpers';
import '@/utils/calendarioPtBr';
import { rotuloPeriodo } from '@/utils/relatorioHelpers';
import { somarDias } from '@/utils/resultadoHelpers';
import { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Calendar } from 'react-native-calendars';

type Props = {
  /** Hoje (AAAA-MM-DD): último dia que pode ser escolhido. */
  hoje: string;
  /** Faixa já aplicada (AAAA-MM-DD), para reabrir nela. */
  inicio?: string;
  fim?: string;
  onAplicar: (inicio: string, fim: string) => void;
  onFechar: () => void;
};

function marcarFaixa(inicio: string, fim: string) {
  const marcadas: Record<string, object> = {};
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) {
    marcadas[dia] = {
      color: colors.blue[600],
      textColor: colors.white,
      startingDay: dia === inicio,
      endingDay: dia === fim,
    };
  }
  return marcadas;
}

/**
 * Calendário de início e fim: o primeiro toque marca o início e o segundo, o fim (um toque só vale
 * como um dia). Monte só enquanto estiver aberto: a escolha não aplicada se perde ao fechar.
 */
export function SeletorFaixaDatas({ hoje, inicio: inicioAtual, fim: fimAtual, onAplicar, onFechar }: Props) {
  const [inicio, setInicio] = useState(inicioAtual ?? null);
  const [fim, setFim] = useState(fimAtual ?? null);

  const tocarDia = ({ dateString }: { dateString: string }) => {
    if (inicio && !fim && dateString >= inicio) {
      setFim(dateString);
    } else {
      setInicio(dateString);
      setFim(null);
    }
  };

  const ultimo = fim ?? inicio;
  const erro = inicio && ultimo ? validarFaixa(inicio, ultimo, hoje) : null;
  const podeAplicar = !!inicio && !!ultimo && !erro;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.overlay} testID="seletor-faixa-datas">
        <View style={styles.card}>
          <Text style={styles.titulo}>Período</Text>
          <Text style={[styles.resumo, !!erro && styles.erro]}>
            {erro ?? (inicio && ultimo ? rotuloPeriodo(inicio, ultimo) : 'Toque no primeiro e no último dia.')}
          </Text>
          <Calendar
            testID="calendario-faixa"
            current={ultimo ?? hoje}
            maxDate={hoje}
            markingType="period"
            markedDates={inicio && ultimo ? marcarFaixa(inicio, ultimo) : {}}
            onDayPress={tocarDia}
            firstDay={0}
            enableSwipeMonths
            theme={{ todayTextColor: colors.blue[600], arrowColor: colors.blue[600] }}
          />
          <View style={styles.acoes}>
            <TouchableOpacity onPress={onFechar} style={styles.botao} accessibilityRole="button">
              <Text style={styles.texto}>Fechar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => podeAplicar && onAplicar(inicio, ultimo)}
              disabled={!podeAplicar}
              style={[styles.botao, styles.aplicar, !podeAplicar && styles.desabilitado]}
              accessibilityRole="button"
              accessibilityState={{ disabled: !podeAplicar }}
            >
              <Text style={[styles.texto, styles.textoAplicar]}>Aplicar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay.claro, justifyContent: 'center', padding: 16 },
  card: { backgroundColor: colors.white, borderRadius: 12, padding: 16 },
  titulo: { fontSize: 18, fontWeight: '700', color: colors.gray[800] },
  resumo: { fontSize: 15, color: colors.gray[700], marginTop: 4, marginBottom: 8 },
  erro: { color: colors.red[500] },
  acoes: { flexDirection: 'row', gap: 10, marginTop: 12 },
  botao: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gray[100],
  },
  aplicar: { backgroundColor: colors.blue[600] },
  texto: { color: colors.gray[700], fontWeight: '700', fontSize: 16 },
  textoAplicar: { color: colors.white },
  desabilitado: { opacity: 0.5 },
});
