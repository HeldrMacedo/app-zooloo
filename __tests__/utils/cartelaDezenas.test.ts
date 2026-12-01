import {
  JOGOS_DEZENAS,
  ajustarAModalidade,
  alternarDezena,
  ehJogoDezenas,
  formatarDezena,
  gerarLote,
  possivelRetorno,
  sortearDezenas,
} from '@/utils/cartelaDezenas';

/** Gerador determinístico (LCG) para os sorteios ficarem reproduzíveis. */
const semente = (inicial: number) => {
  let s = inicial;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
};

describe('cartelaDezenas', () => {
  it('identifica os jogos de dezenas pelo filtro_banca', () => {
    expect(ehJogoDezenas(1)).toBe(false);
    expect(ehJogoDezenas(2)).toBe(true);
    expect(ehJogoDezenas(3)).toBe(true);
    expect(ehJogoDezenas(4)).toBe(true);
    expect(ehJogoDezenas(5)).toBe(false);
    expect(JOGOS_DEZENAS[2]).toEqual({ sigla: 'QUI', nome: 'Quininha' });
    expect(JOGOS_DEZENAS[3].sigla).toBe('SEN');
    expect(JOGOS_DEZENAS[4].sigla).toBe('LOT');
  });

  it('formata a dezena com 2 dígitos', () => {
    expect(formatarDezena(5)).toBe('05');
    expect(formatarDezena(80)).toBe('80');
  });

  describe('alternarDezena', () => {
    it('marca em ordem e desmarca', () => {
      const marcadas = alternarDezena(['10'], '03', 3);
      expect(marcadas).toEqual(['03', '10']);
      expect(alternarDezena(marcadas, '10', 3)).toEqual(['03']);
    });

    it('não passa da quantidade da modalidade', () => {
      const cheia = ['01', '02', '03'];
      expect(alternarDezena(cheia, '04', 3)).toBe(cheia);
      // Desmarcar com a cartela cheia continua valendo.
      expect(alternarDezena(cheia, '02', 3)).toEqual(['01', '03']);
    });
  });

  it('ajusta as marcadas à modalidade escolhida', () => {
    expect(ajustarAModalidade(['05', '30', '70', '80'], 13, 60)).toEqual(['05', '30']);
    expect(ajustarAModalidade(['01', '02', '03', '04'], 2, 80)).toEqual(['01', '02']);
  });

  it('sorteia a quantidade exata de dezenas distintas dentro da cartela', () => {
    const dezenas = sortearDezenas(13, 80, semente(7));
    expect(dezenas).toHaveLength(13);
    expect(new Set(dezenas).size).toBe(13);
    expect([...dezenas].sort()).toEqual(dezenas);
    dezenas.forEach((d) => {
      expect(d).toMatch(/^\d{2}$/);
      expect(Number(d)).toBeGreaterThanOrEqual(1);
      expect(Number(d)).toBeLessThanOrEqual(80);
    });
    // Cartela toda: todas as dezenas.
    expect(sortearDezenas(5, 5, semente(1))).toEqual(['01', '02', '03', '04', '05']);
  });

  it('usa Math.random sem gerador informado', () => {
    expect(sortearDezenas(6, 60)).toHaveLength(6);
  });

  it('gera um lote de cartelas distintas', () => {
    const lote = gerarLote(3, 17, 25, semente(3));
    expect(lote).toHaveLength(3);
    expect(new Set(lote.map((c) => c.join(','))).size).toBe(3);
    lote.forEach((c) => expect(c).toHaveLength(17));
  });

  it('lote para quando a cartela não tem combinações distintas suficientes', () => {
    // 2 dezenas numa cartela de 2: só existe uma cartela possível.
    expect(gerarLote(3, 2, 2, semente(9))).toEqual([['01', '02']]);
  });

  it('possível retorno é valor vezes o prêmio máximo da modalidade', () => {
    expect(possivelRetorno(1.5, 4000)).toBe(6000);
    expect(possivelRetorno(0, 4000)).toBe(0);
    expect(possivelRetorno(2, 0)).toBe(0);
  });
});
