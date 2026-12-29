import { casasDaData } from '@/utils/casasDaData';

describe('casasDaData', () => {
  it('dia e mês em quatro casas, na hora local do aparelho', () => {
    expect(casasDaData(new Date(2026, 11, 28))).toEqual(['2', '8', '1', '2']);
    expect(casasDaData(new Date(2027, 0, 5))).toEqual(['0', '5', '0', '1']);
    expect(casasDaData(new Date(2026, 11, 28, 23, 59))).toEqual(['2', '8', '1', '2']);
  });
});
