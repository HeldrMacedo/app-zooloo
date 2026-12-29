import type { Cores } from '@/assets/styles/cores';
import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { useCalendario } from '@/components/ui/calendario';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { validarFaixa } from '@/utils/bilheteHelpers';
import '@/utils/calendarioPtBr';
import { rotuloPeriodo } from '@/utils/relatorioHelpers';
import { somarDias } from '@/utils/resultadoHelpers';
import { useState } from 'react';
import { Modal, Text, View } from 'react-native';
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

function marcarFaixa(inicio: string, fim: string, cores: Cores) {
  const marcadas: Record<string, object> = {};
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) {
    marcadas[dia] = {
      color: cores.botao,
      textColor: cores.botaoTexto,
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
  const styles = useStyles();
  const { cores } = useTema();
  const { key, theme } = useCalendario();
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
            key={key}
            testID="calendario-faixa"
            current={ultimo ?? hoje}
            maxDate={hoje}
            markingType="period"
            markedDates={inicio && ultimo ? marcarFaixa(inicio, ultimo, cores) : {}}
            onDayPress={tocarDia}
            firstDay={0}
            enableSwipeMonths
            theme={theme}
          />
          <View style={styles.acoes}>
            <View style={styles.acao}>
              <Botao variante="contorno" titulo="Fechar" onPress={onFechar} />
            </View>
            <View style={styles.acao}>
              <Botao titulo="Aplicar" onPress={() => podeAplicar && onAplicar(inicio, ultimo)} disabled={!podeAplicar} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = criarEstilos((cores) => ({
  overlay: { flex: 1, backgroundColor: cores.veu, justifyContent: 'center', padding: 16 },
  card: { backgroundColor: cores.superficie, borderRadius: 20, padding: 16 },
  titulo: { ...tipografia.secao, color: cores.texto },
  resumo: { ...tipografia.texto, color: cores.texto, marginTop: 4, marginBottom: 8 },
  erro: { color: cores.erro },
  acoes: { flexDirection: 'row', gap: 10, marginTop: 12 },
  acao: { flex: 1 },
}));
