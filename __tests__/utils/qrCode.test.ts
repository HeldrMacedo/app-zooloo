import {
  MARGEM_QR,
  codigoBilheteValido,
  conteudoQrPule,
  matrizQr,
  normalizarCodigoBilhete,
  trechosEscuros,
} from '@/utils/qrCode';

describe('normalizarCodigoBilhete / codigoBilheteValido', () => {
  it('passa para maiúsculas e tira espaços das pontas', () => {
    expect(normalizarCodigoBilhete('  2611a0ebbb\n')).toBe('2611A0EBBB');
  });

  it('aceita o formato do backend e recusa o resto', () => {
    expect(codigoBilheteValido('261115D0EBBB')).toBe(true);
    expect(codigoBilheteValido(' 261115d0ebbb ')).toBe(true);
    expect(codigoBilheteValido('abc')).toBe(false);
    expect(codigoBilheteValido('ABC 123')).toBe(false);
    expect(codigoBilheteValido('https://exemplo.com/x')).toBe(false);
    expect(codigoBilheteValido('A'.repeat(61))).toBe(false);
  });
});

describe('conteudoQrPule', () => {
  it('é só o código de autorização normalizado', () => {
    expect(conteudoQrPule('261115d0ebbb')).toBe('261115D0EBBB');
  });

  it('sem autorização válida não há QR', () => {
    expect(conteudoQrPule(undefined)).toBeNull();
    expect(conteudoQrPule('')).toBeNull();
    expect(conteudoQrPule('12')).toBeNull();
  });
});

describe('matrizQr', () => {
  const m = matrizQr('261115D0EBBB');

  it('é quadrada: versão 1 (21 módulos) mais a margem', () => {
    expect(m).toHaveLength(21 + MARGEM_QR * 2);
    m.forEach((linha) => {
      expect(linha).toHaveLength(m.length);
      expect(linha).toMatch(/^[01]+$/);
    });
  });

  it('a margem é toda branca', () => {
    const n = m.length;
    for (let i = 0; i < MARGEM_QR; i++) {
      expect(m[i]).toBe('0'.repeat(n));
      expect(m[n - 1 - i]).toBe('0'.repeat(n));
    }
    m.forEach((linha) => {
      expect(linha.slice(0, MARGEM_QR)).toBe('0'.repeat(MARGEM_QR));
      expect(linha.slice(n - MARGEM_QR)).toBe('0'.repeat(MARGEM_QR));
    });
  });

  it('tem os três padrões de posição nos cantos', () => {
    const o = MARGEM_QR;
    const fim = m.length - MARGEM_QR - 7;
    for (const [lin, col] of [[o, o], [o, fim], [fim, o]]) {
      expect(m[lin].slice(col, col + 7)).toBe('1111111');
      expect(m[lin + 1].slice(col, col + 7)).toBe('1000001');
      expect(m[lin + 3].slice(col, col + 7)).toBe('1011101');
      expect(m[lin + 6].slice(col, col + 7)).toBe('1111111');
    }
  });

  it('códigos diferentes geram QRs diferentes', () => {
    expect(matrizQr('261115D0EBBB')).not.toEqual(matrizQr('261115D0EBBC'));
  });
});

describe('trechosEscuros', () => {
  it('agrupa módulos escuros seguidos', () => {
    expect(trechosEscuros('0110111001')).toEqual([
      [1, 2],
      [4, 3],
      [9, 1],
    ]);
    expect(trechosEscuros('0000')).toEqual([]);
  });
});
