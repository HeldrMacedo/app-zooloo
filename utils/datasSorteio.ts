import { colors } from '@/assets/styles/colors';

const ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** '2026-11-15' -> '15/11/2026'. Entrada fora de AAAA-MM-DD volta como veio. */
export const formatarDataBR = (iso: string): string => {
  const m = ISO_DATA.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

/** Datas >= hoje, sem repetir, em ordem crescente (AAAA-MM-DD compara como texto). */
export const filtrarDatasFuturas = (datas: string[], hoje: string): string[] =>
  Array.from(new Set(datas.filter((d) => d >= hoje))).sort();

/**
 * "Hoje" do calendário. O servidor só devolve datas ainda vendáveis, então uma data dele
 * anterior à do aparelho significa relógio do aparelho adiantado: vale a do servidor.
 */
export const referenciaHoje = (datas: string[], hojeAparelho: string): string =>
  datas.reduce((menor, d) => (d < menor ? d : menor), hojeAparelho);

/** Hoje, se houver sorteio hoje; senão a primeira data futura; null se não houver nenhuma. */
export const escolherDataInicial = (datas: string[], hoje: string): string | null => {
  const futuras = filtrarDatasFuturas(datas, hoje);
  return futuras[0] ?? null;
};

export type MarcacaoData = {
  marked?: boolean;
  disabled: boolean;
  disableTouchEvent: boolean;
  selected?: boolean;
  selectedColor?: string;
};

/** markedDates do react-native-calendars: só as datas disponíveis ficam habilitadas. */
export const montarMarkedDates = (
  datas: string[],
  selecionada: string | null,
): Record<string, MarcacaoData> => {
  const marcadas: Record<string, MarcacaoData> = {};
  for (const data of datas) {
    marcadas[data] = { marked: true, disabled: false, disableTouchEvent: false };
    if (data === selecionada) {
      marcadas[data] = { ...marcadas[data], selected: true, selectedColor: colors.blue[600] };
    }
  }
  return marcadas;
};
