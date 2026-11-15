import { colors } from '@/assets/styles/colors';
import {
  escolherDataInicial,
  filtrarDatasFuturas,
  formatarDataBR,
  montarMarkedDates,
  referenciaHoje,
} from '@/utils/datasSorteio';

describe('formatarDataBR', () => {
  it('converte AAAA-MM-DD em DD/MM/AAAA', () => {
    expect(formatarDataBR('2026-11-15')).toBe('15/11/2026');
  });

  it('devolve a entrada quando não está no formato AAAA-MM-DD', () => {
    expect(formatarDataBR('15/11/2026')).toBe('15/11/2026');
    expect(formatarDataBR('')).toBe('');
  });
});

describe('filtrarDatasFuturas', () => {
  it('descarta datas anteriores a hoje, remove repetidas e ordena', () => {
    expect(
      filtrarDatasFuturas(['2026-11-17', '2026-11-14', '2026-11-15', '2026-11-17', '2026-11-16'], '2026-11-15'),
    ).toEqual(['2026-11-15', '2026-11-16', '2026-11-17']);
  });

  it('lista vazia continua vazia', () => {
    expect(filtrarDatasFuturas([], '2026-11-15')).toEqual([]);
  });
});

describe('escolherDataInicial', () => {
  it('escolhe hoje quando hoje está disponível', () => {
    expect(escolherDataInicial(['2026-11-16', '2026-11-15'], '2026-11-15')).toBe('2026-11-15');
  });

  it('sem hoje, escolhe a primeira data futura', () => {
    expect(escolherDataInicial(['2026-11-20', '2026-11-14', '2026-11-18'], '2026-11-15')).toBe('2026-11-18');
  });

  it('sem datas futuras devolve null', () => {
    expect(escolherDataInicial([], '2026-11-15')).toBeNull();
    expect(escolherDataInicial(['2026-11-01'], '2026-11-15')).toBeNull();
  });
});

describe('montarMarkedDates', () => {
  it('habilita e marca cada data disponível', () => {
    expect(montarMarkedDates(['2026-11-15', '2026-11-16'], null)).toEqual({
      '2026-11-15': { marked: true, disabled: false, disableTouchEvent: false },
      '2026-11-16': { marked: true, disabled: false, disableTouchEvent: false },
    });
  });

  it('destaca a data selecionada', () => {
    expect(montarMarkedDates(['2026-11-15', '2026-11-16'], '2026-11-16')['2026-11-16']).toEqual({
      marked: true,
      disabled: false,
      disableTouchEvent: false,
      selected: true,
      selectedColor: colors.blue[600],
    });
  });

  it('não habilita data selecionada que não está disponível', () => {
    expect(montarMarkedDates(['2026-11-15'], '2026-11-20')['2026-11-20']).toBeUndefined();
  });
});

describe('referenciaHoje', () => {
  it('usa a data do aparelho quando o servidor não tem data anterior a ela', () => {
    expect(referenciaHoje(['2026-11-15', '2026-11-17'], '2026-11-15')).toBe('2026-11-15');
    expect(referenciaHoje(['2026-11-17'], '2026-11-14')).toBe('2026-11-14');
  });

  it('usa a menor data do servidor quando o relógio do aparelho está adiantado', () => {
    expect(referenciaHoje(['2026-11-17', '2026-11-15'], '2026-11-16')).toBe('2026-11-15');
  });

  it('sem datas usa a data do aparelho', () => {
    expect(referenciaHoje([], '2026-11-15')).toBe('2026-11-15');
  });
});
