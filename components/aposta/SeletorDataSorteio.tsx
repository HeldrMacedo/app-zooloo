import { colors } from '@/assets/styles/colors';
import { montarMarkedDates } from '@/utils/datasSorteio';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Calendar, LocaleConfig } from 'react-native-calendars';

LocaleConfig.locales['pt-br'] = {
  monthNames: [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ],
  monthNamesShort: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  dayNames: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  today: 'Hoje',
};
LocaleConfig.defaultLocale = 'pt-br';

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
            testID="calendario-sorteio"
            current={dataSelecionada ?? hoje}
            minDate={hoje}
            disabledByDefault
            markedDates={montarMarkedDates(datasDisponiveis, dataSelecionada)}
            onDayPress={handleDayPress}
            firstDay={0}
            enableSwipeMonths
            theme={{
              todayTextColor: colors.blue[600],
              arrowColor: colors.blue[600],
              dotColor: colors.blue[600],
              selectedDayBackgroundColor: colors.blue[600],
            }}
          />
          <TouchableOpacity onPress={onFechar} style={styles.botaoFechar} testID="fechar-seletor-data">
            <Text style={styles.textoFechar}>Fechar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 16,
  },
  titulo: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.gray[800],
    marginBottom: 8,
  },
  botaoFechar: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gray[100],
  },
  textoFechar: {
    color: colors.gray[700],
    fontWeight: '700',
    fontSize: 16,
  },
});
