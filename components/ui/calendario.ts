import type { CalendarProps } from 'react-native-calendars';
import { fontFamily } from '@/assets/styles/fontFamily';
import { useTema } from '@/hooks/use-tema';

/**
 * Props de tema dos calendários. A biblioteca só lê `theme` ao montar: a `key` remonta o calendário quando o tema troca.
 * Uso: `const { key, theme } = useCalendario()`.
 */
export function useCalendario(): { key: string; theme: CalendarProps['theme'] } {
  const { cores, escuro } = useTema();
  return {
    key: escuro ? 'escuro' : 'claro',
    theme: {
      calendarBackground: cores.superficie,
      monthTextColor: cores.texto,
      dayTextColor: cores.texto,
      textDisabledColor: cores.textoApoio,
      textSectionTitleColor: cores.textoApoio,
      todayTextColor: cores.link,
      arrowColor: cores.link,
      dotColor: cores.link,
      todayDotColor: cores.link,
      selectedDayBackgroundColor: cores.botao,
      selectedDayTextColor: cores.botaoTexto,
      selectedDotColor: cores.botaoTexto,
      textDayFontFamily: fontFamily.medio,
      textMonthFontFamily: fontFamily.titulo,
      textDayHeaderFontFamily: fontFamily.texto,
      textDayHeaderFontSize: 14,
      // O peso vem da família: anula o 300 da biblioteca.
      textDayFontWeight: undefined,
      textMonthFontWeight: undefined,
    },
  };
}
