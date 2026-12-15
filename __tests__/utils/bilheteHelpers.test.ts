import {
  acrescentarSemRepetir,
  limparValorDigitado,
  formatarMoeda,
  formatarDataHora,
  intervaloDoPeriodo,
  temMaisPaginas,
  validarFaixa,
} from '@/utils/bilheteHelpers';

describe('intervaloDoPeriodo', () => {
  const hoje = new Date(2026, 10, 29, 15, 30); // 29/11/2026 (mês 0-based)

  it('"hoje" usa o mesmo dia nas duas pontas', () => {
    expect(intervaloDoPeriodo('hoje', hoje)).toEqual({ dataInicio: '2026-11-29', dataFim: '2026-11-29' });
  });

  it('"7dias" inclui hoje e os 6 dias anteriores', () => {
    expect(intervaloDoPeriodo('7dias', hoje)).toEqual({ dataInicio: '2026-11-23', dataFim: '2026-11-29' });
  });

  it('"30dias" atravessa o mês corretamente', () => {
    expect(intervaloDoPeriodo('30dias', new Date(2026, 11, 5))).toEqual({
      dataInicio: '2026-11-06',
      dataFim: '2026-12-05',
    });
  });
});

describe('validarFaixa', () => {
  const hoje = '2026-12-15';

  it.each([
    ['um dia só', '2026-12-15', '2026-12-15'],
    ['31 dias', '2026-11-15', '2026-12-15'],
    ['31 dias atravessando o ano', '2025-12-10', '2026-01-09'],
  ])('aceita %s', (_nome, inicio, fim) => {
    expect(validarFaixa(inicio, fim, hoje)).toBeNull();
  });

  it.each([
    ['fim antes do início', '2026-12-10', '2026-12-09', 'A data final não pode ser anterior à inicial.'],
    ['data futura', '2026-12-10', '2026-12-16', 'Escolha datas até hoje.'],
    ['mais de 31 dias', '2026-11-14', '2026-12-15', 'Escolha no máximo 31 dias.'],
  ])('recusa %s', (_nome, inicio, fim, erro) => {
    expect(validarFaixa(inicio, fim, hoje)).toBe(erro);
  });
});

describe('temMaisPaginas', () => {
  it('é verdadeiro enquanto o total supera o que já foi carregado', () => {
    expect(temMaisPaginas({ total: 45, pagina: 1, por_pagina: 20 })).toBe(true);
    expect(temMaisPaginas({ total: 45, pagina: 2, por_pagina: 20 })).toBe(true);
  });

  it('é falso na última página', () => {
    expect(temMaisPaginas({ total: 45, pagina: 3, por_pagina: 20 })).toBe(false);
    expect(temMaisPaginas({ total: 0, pagina: 1, por_pagina: 20 })).toBe(false);
  });
});

describe('formatação de exibição', () => {
  it('formata moeda em pt-BR com vírgula', () => {
    expect(formatarMoeda(4)).toBe('R$ 4,00');
    expect(formatarMoeda(1234.5)).toBe('R$ 1.234,50');
    expect(formatarMoeda(1234567.891)).toBe('R$ 1.234.567,89');
    expect(formatarMoeda(999.999)).toBe('R$ 1.000,00');
    expect(formatarMoeda(-5)).toBe('-R$ 5,00');
    expect(formatarMoeda(-0.001)).toBe('R$ 0,00');
    expect(formatarMoeda(0)).toBe('R$ 0,00');
  });

  it('formata data/hora do backend como DD/MM/AAAA HH:MM', () => {
    expect(formatarDataHora('2026-11-29 10:05:33')).toBe('29/11/2026 10:05');
  });

  it('devolve o texto original se não reconhecer o formato', () => {
    expect(formatarDataHora('ontem')).toBe('ontem');
  });
});

describe('acrescentarSemRepetir', () => {
  it('acrescenta a página seguinte descartando bilhetes já em tela', () => {
    const atual = [{ jb_id: 3 }, { jb_id: 2 }];
    expect(acrescentarSemRepetir(atual, [{ jb_id: 2 }, { jb_id: 1 }])).toEqual([
      { jb_id: 3 },
      { jb_id: 2 },
      { jb_id: 1 },
    ]);
  });

  it('não altera a lista original', () => {
    const atual = [{ jb_id: 1 }];
    acrescentarSemRepetir(atual, [{ jb_id: 2 }]);
    expect(atual).toEqual([{ jb_id: 1 }]);
  });
});

describe('limparValorDigitado', () => {
  it.each([
    ['2', '2'],
    ['2,5', '2,5'],
    ['1.555', '1,55'],
    ['1,2,3', '1,23'],
    ['R$ 10,00', '10,00'],
    [',5', ',5'],
    ['', ''],
  ])('%p vira %p', (digitado, esperado) => {
    expect(limparValorDigitado(digitado)).toBe(esperado);
  });
});
