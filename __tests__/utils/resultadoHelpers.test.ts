import type { ResultadosResponse } from '@/types/resultado';
import { COLUNAS_CUPOM, DIVISOR } from '@/utils/comprovante';
import { gerarLinhasResultados, linhaExtracao, linhaPremio, rotuloExtracao, somarDias } from '@/utils/resultadoHelpers';

const resposta = (over: Partial<ResultadosResponse> = {}): ResultadosResponse => ({
  data: '2026-12-03',
  hoje: '2026-12-03',
  data_minima: '2026-11-03',
  resultados: [
    {
      sorteio_id: 10,
      sorteio_numero: 123,
      data_sorteio: '2026-12-03',
      hora_sorteio: '10:40:00',
      extracao_id: 1,
      extracao_descricao: 'Pb10:40',
      numeros: [
        { posicao: 1, numero: '5724', grupo: 6, grupo_descricao: 'Cabra' },
        { posicao: 10, numero: '4300', grupo: 25, grupo_descricao: 'Vaca' },
      ],
    },
  ],
  ...over,
});

describe('somarDias', () => {
  it('anda pelos dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-01', -1)).toBe('2026-11-30');
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('entrada fora de AAAA-MM-DD volta como veio', () => {
    expect(somarDias('03/12/2026', 1)).toBe('03/12/2026');
  });
});

describe('linhas do cupom', () => {
  it('linhaExtracao mostra número do sorteio e extração em maiúsculas', () => {
    expect(linhaExtracao(resposta().resultados[0])).toBe('000123 PB10:40');
  });

  it('linhaPremio alinha posição e mostra grupo com 2 dígitos e o bicho', () => {
    expect(linhaPremio({ posicao: 1, numero: '5724', grupo: 6, grupo_descricao: 'Cabra' })).toBe(' 1º 5724  06 CABRA');
    expect(linhaPremio({ posicao: 10, numero: '4300', grupo: 25, grupo_descricao: 'Vaca' })).toBe('10º 4300  25 VACA');
  });

  it('linhaPremio sem grupo (jogos de dezenas) mostra só o número', () => {
    expect(linhaPremio({ posicao: 2, numero: '05', grupo: null, grupo_descricao: null })).toBe(' 2º 05');
  });

  it('gerarLinhasResultados monta cabeçalho, sorteios e divisores dentro da largura do cupom', () => {
    const linhas = gerarLinhasResultados(resposta());
    expect(linhas).toEqual([
      'ZOOLOO - RESULTADOS',
      'Data: 03/12/2026',
      DIVISOR,
      '000123 PB10:40',
      ' 1º 5724  06 CABRA',
      '10º 4300  25 VACA',
      DIVISOR,
    ]);
    linhas.forEach((l) => expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM));
  });

  it('gerarLinhasResultados sem resultados avisa que nada foi lançado', () => {
    expect(gerarLinhasResultados(resposta({ resultados: [] }))).toEqual([
      'ZOOLOO - RESULTADOS',
      'Data: 03/12/2026',
      DIVISOR,
      'Nenhum resultado lançado.',
      DIVISOR,
    ]);
  });
});

describe('sorteio instantâneo nos resultados', () => {
  const base = resposta().resultados[0];

  it('rotuloExtracao marca o sorteio instantâneo', () => {
    expect(rotuloExtracao(base)).toBe('PB10:40');
    expect(rotuloExtracao({ ...base, instantanea: false })).toBe('PB10:40');
    expect(rotuloExtracao({ ...base, extracao_descricao: 'Rapidinha', instantanea: true })).toBe('RAPIDINHA - INSTANTÂNEA');
    // Descrição que já diz "instantânea" não repete a marca.
    expect(rotuloExtracao({ ...base, extracao_descricao: 'Instantânea', instantanea: true })).toBe('INSTANTÂNEA');
  });

  it('cupom leva a marca na linha da extração', () => {
    const r = { ...base, sorteio_numero: 31, extracao_descricao: 'Rapidinha', instantanea: true };
    expect(linhaExtracao(r)).toBe('000031 RAPIDINHA - INSTANTÂNEA');
    expect(gerarLinhasResultados(resposta({ resultados: [r] }))).toContain('000031 RAPIDINHA - INSTANTÂNEA');
  });
});
