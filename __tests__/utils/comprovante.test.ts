import {
  COLUNAS_CUPOM,
  cabecalhoPule,
  divisor,
  divisorApostas,
  gerarLinhasComprovante,
  linhaSorteio,
  FALHA_RESULTADO,
  linhasPremioJI,
  linhasResultadoJI,
  quebrarDezenas,
  quebrarTexto,
} from '@/utils/comprovante';

const PULE = {
  nome_banca: 'Zooloo',
  dias_reclamacao: 6,
  milhar_brinde: { valor_minimo: '5.00', valor_premio: '300.00' },
};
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
    pule: PULE,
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

  it('venda no Pix mostra Pix no pagamento', () => {
    const linhas = gerarLinhasComprovante({ ...bilhete([sorteio()]), meio_pagamento: 'PIX' });
    expect(linhas.slice(-2)).toEqual(['Pagamento:', 'Pix']);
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

describe('jogo instantâneo no pule', () => {
  const numeros = [
    { posicao: 1, numero: '8219', grupo: 5, grupo_descricao: 'CACHORRO' },
    { posicao: 2, numero: '4500', grupo: 25, grupo_descricao: 'VACA' },
    { posicao: 3, numero: '0937', grupo: 10, grupo_descricao: 'COELHO' },
  ];
  const inst = (over: Record<string, unknown> = {}) =>
    sorteio({
      sorteio_numero: 31,
      data_sorteio: '2026-12-05',
      extracao_descricao: 'Instantânea',
      modalidade_apresentacao: 'Milhar Instantânea',
      modalidade_sigla: 'MINST',
      palpites: ['2545', '6545'],
      colocao_inicial: 1,
      colocao_final: 1,
      total_sorteio: 1,
      instantanea: true,
      numeros_sorteados: numeros,
      ...over,
    });

  const resultado = (item: any, outros: any[] = [], premio_total: any = 0) =>
    linhasResultadoJI({ ...bilhete([item, ...outros]), premio_total } as any, item);

  it('linhasResultadoJI: "posicao - numero grupo" só no item instantâneo', () => {
    expect(resultado(inst())).toEqual(['Resultado JI:', '1 - 8219 05', '2 - 4500 25', '3 - 0937 10']);
    expect(resultado(sorteio())).toEqual([]);
    expect(resultado(inst({ numeros_sorteados: [] }))).toEqual([]);
  });

  it('linhasPremioJI: frase conforme o prêmio do backend', () => {
    expect(linhasPremioJI({ ...bilhete([inst()]), premio_total: 0 })).toEqual([
      'Não foi desta vez! Tente a sorte novamente!',
      'Prêmio: R$ 0,00',
    ]);
    expect(linhasPremioJI({ ...bilhete([inst()]), premio_total: 4000 })).toEqual(['parabéns !', 'Prêmio: R$ 4000,00']);
    expect(linhasPremioJI(bilhete([sorteio()]))).toEqual([]);
  });

  it('falha de resultado: avisa sem frase de derrota, de vitória nem valor de prêmio', () => {
    const parcial = inst({ colocao_final: 5 });
    for (const [item, premio_total] of [
      [inst({ numeros_sorteados: [] }), 0],
      [inst({ numeros_sorteados: undefined }), 4000],
      [inst({ numeros_sorteados: [null] }), 0],
      [parcial, 0],
      [inst(), undefined],
    ] as const) {
      const b = { ...bilhete([item]), premio_total } as any;
      expect(linhasPremioJI(b)).toEqual([FALHA_RESULTADO]);
      const texto = gerarLinhasComprovante(b, { colunas: 32 }).join(' ');
      expect(texto).toContain('Falha ao receber o resultado.');
      expect(texto).not.toMatch(/Não foi desta vez|parabéns|Prêmio:/);
    }
    // Números incompletos não são impressos como resultado.
    expect(resultado(parcial)).toEqual([]);
    // Uma falha basta: nem os números que chegaram inteiros aparecem.
    expect(resultado(inst(), [parcial])).toEqual([]);
    expect(resultado(inst(), [], null)).toEqual([]);
    const misto = { ...bilhete([inst(), parcial]), premio_total: 4000 } as any;
    expect(gerarLinhasComprovante(misto, { colunas: 32 }).join(' ')).not.toContain('Resultado JI:');
  });

  it('cabeçalho com o número do bilhete e "Instantâneo"', () => {
    expect(cabecalhoPule(bilhete([inst()]))).toBe('000012 Instantâneo');
    expect(cabecalhoPule(bilhete([sorteio()]))).toBe('000002 CM 17:00');
    expect(cabecalhoPule(bilhete(undefined))).toBe('000001 JOGO DO BICHO');
  });

  it('pule impresso: resultado abaixo de cada item e prêmio depois do total', () => {
    const dezena = inst({
      jb_sorteio_id: 2,
      sorteio_numero: 32,
      modalidade_apresentacao: 'Dezena Instantânea',
      modalidade_sigla: 'DINST',
      palpites: ['85', '94'],
      colocao_final: 5,
      total_sorteio: 5,
      numeros_sorteados: ['1185', '2204', '3310', '4421', '5532'].map((numero, i) => ({
        posicao: i + 1, numero, grupo: 22, grupo_descricao: 'TIGRE',
      })),
    });
    const linhas = gerarLinhasComprovante({ ...bilhete([inst(), dezena]), total_bilhete: 6, premio_total: 0 });

    expect(linhas.slice(0, 10)).toEqual([
      'ZOOLOO - COMPROVANTE',
      'Aut: AB12CD34',
      'Data: 2026-11-15',
      'Pule - Sorteio',
      '000012 Instantâneo',
      'Ponto: CENTRO',
      'Data: 2026-11-15 10:30:00',
      'Terminal: 7',
      'Operador: JOÃO',
      DIVISOR_APOSTAS,
    ]);
    const milhar = linhas.indexOf('MINST 1');
    expect(linhas.slice(milhar, milhar + 6)).toEqual([
      'MINST 1',
      'R$ 1,00',
      'Resultado JI:',
      '1 - 8219 05',
      '2 - 4500 25',
      '3 - 0937 10',
    ]);
    const dez = linhas.indexOf('DINST 1 ao 5');
    expect(linhas.slice(dez, dez + 8)).toEqual([
      'DINST 1 ao 5', 'R$ 5,00', 'Resultado JI:', '1 - 1185 22', '2 - 2204 22', '3 - 3310 22', '4 - 4421 22', '5 - 5532 22',
    ]);
    const total = linhas.indexOf('Total:');
    expect(linhas.slice(total, total + 6)).toEqual([
      'Total:',
      'R$ 6,00',
      DIVISOR,
      'Não foi desta vez! Tente a sorte novamente!',
      'Prêmio: R$ 0,00',
      DIVISOR,
    ]);
  });

  it('bilhete comum não muda', () => {
    const linhas = gerarLinhasComprovante(bilhete([sorteio()]));
    expect(linhas).not.toContain('Resultado JI:');
    expect(linhas.some((l) => l.startsWith('Prêmio:'))).toBe(false);
  });
});

describe('textos da banca (bloco pule do backend)', () => {
  const comPule = (pule: unknown) => gerarLinhasComprovante({ ...bilhete([sorteio()]), pule });
  const bancaX = { ...PULE, nome_banca: 'Banca X', dias_reclamacao: 3 };

  it('usa nome da banca, prazo de reclamação e valores da milhar brinde', () => {
    const linhas = comPule({ ...bancaX, milhar_brinde: { valor_minimo: '10.00', valor_premio: '450.50' } });
    const texto = linhas.join(' ');
    expect(linhas[0]).toBe('BANCA X - COMPROVANTE');
    expect(linhas).toContain('Reclamações: 3 dia(s)');
    expect(texto).toContain('A PARTIR DE 10,00');
    expect(texto).toContain('VALOR DE 450,50.');
  });

  it('brinde concedido sai como item, com o número e o prêmio concedido, mesmo com a promoção desligada', () => {
    const brinde = sorteio({
      modalidade_apresentacao: 'Milhar Brinde', modalidade_sigla: 'MB', palpites: ['0427'],
      colocao_final: 1, valor_palpites: 0, total_sorteio: 0, previsao_premio: 300,
    });
    const linhas = gerarLinhasComprovante({ ...bilhete([sorteio(), brinde]), pule: { ...PULE, milhar_brinde: null } });
    const i = linhas.indexOf('MILHAR BRINDE');
    expect(linhas[i + 1]).toMatch(/^0427\.+$/);
    expect(linhas.slice(i, i + 4)).toContain('BRINDE - PRÊMIO R$ 300,00');
    expect(linhas.join()).not.toContain('R$ 0,00');
    expect(linhas).toContain('R$ 8,00');
  });

  it('milhar_brinde null não imprime o texto do brinde', () => {
    const linhas = comPule({ ...bancaX, milhar_brinde: null });
    expect(linhas.some((l) => l.includes('BRINDE') || l.includes('ATENÇÃO'))).toBe(false);
    expect(linhas).toContain('Reclamações: 3 dia(s)');
  });

  it.each([undefined, null])('sem o bloco (%s) não inventa banca, prazo nem brinde', (pule) => {
    const linhas = comPule(pule);
    expect(linhas[0]).toBe('COMPROVANTE');
    expect(linhas.some((l) => l.startsWith('Reclamações') || l.includes('BRINDE') || l.includes('ZOOLOO'))).toBe(false);
    const aviso = linhas.indexOf('-- BILHETE VÁLIDO PARA RECLAMAÇÃO --');
    expect(linhas.slice(aviso + 1, aviso + 3)).toEqual([DIVISOR, 'AB12CD34']);
  });

  it('nome da banca vazio no cadastro sai só COMPROVANTE', () => {
    expect(comPule({ ...bancaX, nome_banca: '' })[0]).toBe('COMPROVANTE');
  });
});

describe('largura por impressora', () => {
  const dezenas = Array.from({ length: 45 }, (_, i) => String(i + 1).padStart(2, '0'));

  it.each([32, 47, 48])('divisores ocupam exatamente %i colunas', (colunas) => {
    expect(divisor(colunas)).toBe('-'.repeat(colunas));
    expect(divisorApostas(colunas)).toHaveLength(colunas);
    expect(divisorApostas(colunas)).toMatch(/^-+APOSTAS-+$/);
  });

  it('quebrarTexto quebra entre palavras, parte a palavra maior que a linha e não perde nada', () => {
    expect(quebrarTexto('cabe  assim', 32)).toEqual(['cabe  assim']);
    expect(quebrarTexto('um dois tres', 7)).toEqual(['um dois', 'tres']);
    expect(quebrarTexto('a ABCDEFGHIJ z', 4)).toEqual(['a', 'ABCD', 'EFGH', 'IJ z']);
  });

  it.each([24, 32, 48, 80])('pule com textos longos cabe em %i colunas sem cortar', (colunas) => {
    const palpites = Array.from({ length: 20 }, (_, i) => String(1000 + i));
    const dados = {
      ...bilhete([
        sorteio({ palpites, extracao_descricao: 'EXTRAÇÃO COM NOME BEM COMPRIDO DA TARDE' }),
        sorteio({ palpites: dezenas, modalidade_apresentacao: 'Quininha 45', modalidade_sigla: 'QUI' }),
      ]),
      vendedor_nome: 'Maria Aparecida dos Santos Oliveira de Albuquerque Filha',
      pule: { ...PULE, nome_banca: 'Banca com um nome realmente muito comprido' },
    };
    const linhas = gerarLinhasComprovante(dados, { colunas });
    const texto = linhas.join(' ');

    expect(linhas.filter((l) => l.length > colunas)).toEqual([]);
    expect(texto).toContain('Operador: MARIA APARECIDA DOS SANTOS OLIVEIRA DE ALBUQUERQUE FILHA');
    expect(texto).toContain(palpites.join(', '));
    expect(texto).toContain(dezenas.join(' '));
    expect(linhas).toContain(divisor(colunas));
    expect(linhas).toContain(divisorApostas(colunas));
  });

  it('pule instantâneo cabe em 32 colunas', () => {
    const inst = sorteio({ instantanea: true, numeros_sorteados: [{ posicao: 1, numero: '8219', grupo: 5 }] });
    const linhas = gerarLinhasComprovante({ ...bilhete([inst]), premio_total: 0 }, { colunas: 32 });
    expect(linhas.filter((l) => l.length > 32)).toEqual([]);
  });

  it('palpites curtos completam com pontos até duas colunas antes do fim', () => {
    const linhas = gerarLinhasComprovante(bilhete([sorteio()]), { colunas: 32 });
    expect(linhas).toContain('1234, 5678'.padEnd(30, '.'));
  });
});
