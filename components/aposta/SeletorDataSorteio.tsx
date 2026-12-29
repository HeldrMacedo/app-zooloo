import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { useCalendario } from '@/components/ui/calendario';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import '@/utils/calendarioPtBr';
import { montarMarkedDates } from '@/utils/datasSorteio';
import { Modal, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';

type Props = {
  visible: boolean;
  /** Datas AAAA-MM-DD com sorteio vendável (SorteioRestService::datas). */
  datasDisponiveis: string[];
  dataSelecionada: string | null;
  /** Hoje (AAAA-MM-DD); dias anteriores ficam bloqueados. */
  hoje: string;
  onSelecionar: (data: string) => void;
  onFechar: () => void;
};

/** Calendário da data do sorteio: só dias com sorteio aberto e a partir de hoje são selecionáveis. */
export default function SeletorDataSorteio({
  visible,
  datasDisponiveis,
  dataSelecionada,
  hoje,
  onSelecionar,
  onFechar,
}: Props) {
  const styles = useStyles();
  const { cores } = useTema();
  const { key, theme } = useCalendario();
  const handleDayPress = (day: { dateString: string }) => {
    if (day.dateString >= hoje && datasDisponiveis.includes(day.dateString)) {
      onSelecionar(day.dateString);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.overlay} testID="seletor-data-sorteio">
        <View style={styles.card}>
          <Text style={styles.titulo}>Data do Sorteio</Text>
          <Calendar
            key={key}
            testID="calendario-sorteio"
            current={dataSelecionada ?? hoje}
            minDate={hoje}
            disabledByDefault
            markedDates={montarMarkedDates(datasDisponiveis, dataSelecionada, cores.botao)}
            onDayPress={handleDayPress}
            firstDay={0}
            enableSwipeMonths
            theme={theme}
          />
          <Botao variante="contorno" titulo="Fechar" onPress={onFechar} testID="fechar-seletor-data" />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = criarEstilos((cores) => ({
  overlay: { flex: 1, backgroundColor: cores.veu, justifyContent: 'center', padding: 16 },
  card: { backgroundColor: cores.superficie, borderRadius: 20, padding: 16, gap: 12 },
  titulo: { ...tipografia.secao, color: cores.texto },
}));
