import { COLUNAS_CUPOM, gerarLinhasComprovante, linhaSorteio, quebrarDezenas } from '@/utils/comprovante';

const DIVISOR = '-'.repeat(47);
const DIVISOR_APOSTAS = '-'.repeat(21) + 'APOSTAS' + '-'.repeat(19);

const sorteio = (over: Record<string, unknown> = {}) => ({
  jb_sorteio_id: 1,
  sorteio_id: 9,
  sorteio_numero: 2,
  data_sorteio: '2026-11-17',
  extracao_descricao: 'cm 17:00',
  modalidade_id: 2,
  modalidade_apresentacao: 'Milhar',
  palpites: ['1234', '5678'],
  colocao_inicial: 1,
  colocao_final: 5,
  valor_palpites: 0.4,
  total_sorteio: 4,
  ...over,
});

const bilhete = (sorteios: unknown[] | undefined) =>
  ({
    jb_id: 5,
    bilhete_numero: 12,
    string_autorizacao: 'AB12CD34',
    data_hora: '2026-11-15 10:30:00',
    total_bilhete: 8,
    vendedor_nome: 'joão',
    area_descricao: 'centro',
    terminal_id: 7,
    sorteios,
  }) as any;

const RODAPE = [
  DIVISOR,
  'Total:',
  'R$ 8,00',
  DIVISOR,
  'ATENÇÃO, TODAS AS APOSTAS A PARTIR DE 5,00',
  'TERÃO DIREITO A MILHAR BRINDE, QUE SERÁ',
  'PREMIADA NO VALOR DE 300,00.',
  '-- BILHETE VÁLIDO PARA RECLAMAÇÃO --',
  DIVISOR,
  'Reclamações: 6 dia(s)',
  DIVISOR,
  'AB12CD34',
  'Bilhete: 000012',
  DIVISOR,
  'Pagamento:',
  'Dinheiro',
];

const CABECALHO = [
  'ZOOLOO - COMPROVANTE',
  'Aut: AB12CD34',
  'Data: 2026-11-15',
  'Pule - Sorteio',
  '000002 CM 17:00',
  'Ponto: CENTRO',
  'Data: 2026-11-15 10:30:00',
  'Terminal: 7',
  'Operador: JOÃO',
  DIVISOR_APOSTAS,
];

describe('linhaSorteio', () => {
  it('número com 6 dígitos, extração em maiúsculas e data do sorteio dd/mm/aaaa', () => {
    expect(linhaSorteio(sorteio() as any)).toBe('000002 CM 17:00 17/11/2026');
  });

  it('sem data_sorteio mostra só número e extração', () => {
    expect(linhaSorteio(sorteio({ data_sorteio: undefined }) as any)).toBe('000002 CM 17:00');
  });

  it('sem sorteio_numero usa 000000', () => {
    expect(linhaSorteio(sorteio({ sorteio_numero: undefined }) as any)).toBe('000000 CM 17:00 17/11/2026');
  });
});

describe('gerarLinhasComprovante', () => {
  it('bilhete de 1 sorteio mantém o layout e ganha a linha de extração/data no bloco', () => {
    expect(gerarLinhasComprovante(bilhete([sorteio()]))).toEqual([
      ...CABECALHO,
      '000002 CM 17:00 17/11/2026',
      'MILHAR',
      '1234, 5678' + '.'.repeat(45 - '1234, 5678'.length),
      'M 1 ao 5',
      'R$ 4,00',
      ...RODAPE,
    ]);
  });

  it('bilhete com 2 sorteios de extrações e datas diferentes mostra as duas', () => {
    const linhas = gerarLinhasComprovante(
      bilhete([
        sorteio(),
        sorteio({
          jb_sorteio_id: 2,
          sorteio_numero: 1,
          data_sorteio: '2026-11-18',
          extracao_descricao: 'PT 10:40',
          colocao_final: 1,
        }),
      ]),
    );
    expect(linhas).toContain('000002 CM 17:00 17/11/2026');
    expect(linhas).toContain('000001 PT 10:40 18/11/2026');
    expect(linhas).toContain('M 1');
  });

  it('sem sorteios mantém "APOSTA REGISTRADA" e cabeçalho padrão', () => {
    const linhas = gerarLinhasComprovante(bilhete(undefined));
    expect(linhas.slice(0, 5)).toEqual([
      'ZOOLOO - COMPROVANTE',
      'Aut: AB12CD34',
      'Data: 2026-11-15',
      'Pule - Sorteio',
      '000001 JOGO DO BICHO',
    ]);
    expect(linhas).toContain('APOSTA REGISTRADA');
  });

  it('palpites como string e campos ausentes usam os padrões', () => {
    const linhas = gerarLinhasComprovante({
      jb_id: 0,
      total_bilhete: 0,
      sorteios: [sorteio({ palpites: '9999', modalidade_apresentacao: '', sorteio_numero: 0 })],
    } as any);
    expect(linhas).toContain('Aut: 00000000');
    expect(linhas).toContain('Ponto: PRJ');
    expect(linhas).toContain('Terminal: POS-MOBILE');
    expect(linhas).toContain('Operador: OPERADOR');
    expect(linhas).toContain('Bilhete: 000000');
    expect(linhas).toContain('APOSTA');
    expect(linhas).toContain('J 1 ao 5');
    expect(linhas.some((l) => l.startsWith('9999..'))).toBe(true);
  });

  it.each([
    ['Centena', 'C'],
    ['Dezena', 'D'],
    ['Grupo', 'G'],
    ['Passe', 'PS'],
    ['Duque', 'DD'],
    ['Terno', 'TD'],
    ['Duque de Grupo', 'DG'],
    ['Terno de Grupo', 'TG'],
    ['Milhar e Centena', 'MC'],
    ['Milhar Centena Dezena', 'MCD'],
    ['Milhar e Centena Invertida', 'MCI'],
    ['Centena Dezena', 'CD'],
    ['Milhar Invertida', 'MI'],
    ['Centena Invertida', 'CI'],
    ['Milhar Brinde', 'MB'],
    ['Milhar Brinde Progressiva', 'MBP'],
  ])('sigla de %s é %s', (modalidade, sigla) => {
    const linhas = gerarLinhasComprovante(bilhete([sorteio({ modalidade_apresentacao: modalidade, colocao_final: 1 })]));
    expect(linhas).toContain(`${sigla} 1`);
  });

  it.each([
    ['Seninha 18', 'SEN'],
    ['Quininha 13', 'QUI'],
    ['Lotinha', 'LOT'],
  ])('cartela %s sem sigla do backend vira %s com a quantidade de dezenas', (modalidade, sigla) => {
    const linhas = gerarLinhasComprovante(
      bilhete([sorteio({ modalidade_apresentacao: modalidade, palpites: ['01', '02'], colocao_final: 1 })]),
    );
    expect(linhas).toContain(`${sigla} 2 dezenas`);
    expect(linhas).toContain('01 02');
  });

  it('usa modalidade_sigla devolvida pelo backend no comprovante de combinadas', () => {
    const linhas = gerarLinhasComprovante(
      bilhete([
        sorteio({
          modalidade_apresentacao: 'Duque de Grupo 1/5',
          modalidade_sigla: 'DG1/5',
          palpites: ['05x12', '01x02'],
          colocao_inicial: 1,
          colocao_final: 5,
        }),
      ]),
    );
    expect(linhas).toContain('DUQUE DE GRUPO 1/5');
    expect(linhas).toContain('DG1/5 1 ao 5');
    expect(linhas.some((l) => l.startsWith('05x12, 01x02..'))).toBe(true);
  });

  describe('2ª via', () => {
    it('não marca o comprovante da venda original', () => {
      const linhas = gerarLinhasComprovante(bilhete([sorteio()]));
      expect(linhas.some((l) => l.includes('2ª VIA'))).toBe(false);
    });

    it('marca a 2ª via logo abaixo do título, sem mexer no resto do cupom', () => {
      const original = gerarLinhasComprovante(bilhete([sorteio()]));
      const segunda = gerarLinhasComprovante(bilhete([sorteio()]), { segundaVia: true });

      expect(segunda[0]).toBe('ZOOLOO - COMPROVANTE');
      expect(segunda[1]).toBe('*** 2ª VIA ***');
      expect(segunda.filter((l) => l !== '*** 2ª VIA ***')).toEqual(original);
    });
  });
});

describe('cartela de dezenas no pule', () => {
  const dezenas = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1).padStart(2, '0'));

  it('quebrarDezenas separa por espaço e quebra na largura da térmica', () => {
    const linhas = quebrarDezenas(dezenas(45));
    linhas.forEach((l) => expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM));
    expect(linhas.join(' ').split(' ')).toEqual(dezenas(45));
    expect(linhas[0]).toBe('01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16');
    expect(quebrarDezenas([])).toEqual([]);
  });

  it('Quininha 45 sai em várias linhas e com a quantidade no lugar da colocação', () => {
    const linhas = gerarLinhasComprovante(
      bilhete([
        sorteio({
          modalidade_apresentacao: 'Quininha 45',
          modalidade_sigla: 'QUI',
          palpites: dezenas(45),
          colocao_inicial: 1,
          colocao_final: 3,
          total_sorteio: 2,
        }),
      ]),
    );
    const linhasDezenas = linhas.filter((l) => /^\d{2}( \d{2})*$/.test(l));
    expect(linhasDezenas).toHaveLength(3);
    // O pule inteiro cabe na térmica, rodapé incluído.
    linhas.forEach((l) => expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM));
    expect(linhas).toContain('QUI 45 dezenas');
    expect(linhas).not.toContain('QUI 1 ao 3');
    expect(linhas).toContain('01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16');
  });
});
