import { regraDaModalidade, validarPalpite } from '../../utils/palpiteRegras';
import { aleatorioComSemente, capacidadeSurpresinha, gerarSurpresinha } from '../../utils/surpresinha';

const mod = (sigla: string, digitos: number, qtdColocacao = 1) =>
  regraDaModalidade({ sigla, digitos, qtd_colocacao_premio: qtdColocacao });

describe('aleatorioComSemente', () => {
  it('repete a mesma sequência para a mesma semente', () => {
    const a = aleatorioComSemente(42);
    const b = aleatorioComSemente(42);
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true);
  });
});

describe('gerarSurpresinha', () => {
  const casos: [string, ReturnType<typeof mod>][] = [
    ['milhar', mod('M', 4)],
    ['centena', mod('C', 3)],
    ['dezena', mod('D', 2)],
    ['milhar e centena', mod('MC', 4)],
    ['grupo', mod('G', 2)],
    ['milhar invertida', mod('MI', 10)],
    ['duque de grupo', mod('DG1/5', 5, 2)],
    ['terno de dezena', mod('TD', 8, 3)],
    ['grupo combinado', mod('GCOMB', 5, 1)],
  ];

  it.each(casos)('gera palpites válidos e distintos de %s', (_nome, regra) => {
    const palpites = gerarSurpresinha(regra, 10, aleatorioComSemente(7));
    expect(palpites).toHaveLength(10);
    expect(new Set(palpites).size).toBe(10);
    palpites.forEach((p) => expect(validarPalpite(p, regra)).toBeNull());
  });

  it('é determinístico com semente fixa', () => {
    const regra = mod('M', 4);
    expect(gerarSurpresinha(regra, 3, aleatorioComSemente(1))).toEqual(
      gerarSurpresinha(regra, 3, aleatorioComSemente(1)),
    );
  });

  it('invertida usa o mínimo de dígitos da modalidade', () => {
    const palpites = gerarSurpresinha(mod('CI', 10), 5, aleatorioComSemente(3));
    palpites.forEach((p) => expect(p).toHaveLength(3));
  });

  it('combinação sai com as partes em ordem (05x12 e 12x05 são o mesmo palpite)', () => {
    const palpites = gerarSurpresinha(mod('TG1/5', 8, 3), 20, aleatorioComSemente(11));
    palpites.forEach((p) => {
      const partes = p.split('x');
      expect(partes).toEqual([...partes].sort());
    });
  });

  it('não repete palpites que já estão na lista', () => {
    const regra = mod('G', 2);
    const existentes = Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, '0'));
    expect(gerarSurpresinha(regra, 1, aleatorioComSemente(5), existentes)).toEqual(['25']);
  });

  it('para quando acabam as combinações possíveis', () => {
    const palpites = gerarSurpresinha(mod('G', 2), 30, aleatorioComSemente(9));
    expect(palpites).toHaveLength(25);
  });

  it('modalidade sem fluxo no app não gera nada', () => {
    expect(gerarSurpresinha(mod('BIL', 4), 5, aleatorioComSemente(1))).toEqual([]);
  });

  it('pula os palpites que o filtro recusa e testa cada candidato uma vez no fim', () => {
    const regra = mod('M', 4);
    expect(gerarSurpresinha(regra, 1, aleatorioComSemente(5), [], (p) => p === '9999')).toEqual(['9999']);

    const nenhum = jest.fn(() => false);
    expect(gerarSurpresinha(regra, 1, aleatorioComSemente(5), [], nenhum)).toEqual([]);
    // 50 tentativas às cegas + uma passada pelos 10.000.
    expect(nenhum.mock.calls.length).toBeLessThanOrEqual(10050);
  });

  it('quantidade zero ou negativa não gera nada', () => {
    expect(gerarSurpresinha(mod('M', 4), 0)).toEqual([]);
  });
});

describe('capacidadeSurpresinha', () => {
  it('conta as combinações distintas que a regra aceita', () => {
    expect(capacidadeSurpresinha(mod('M', 4))).toBe(10000);
    expect(capacidadeSurpresinha(mod('G', 2))).toBe(25);
    expect(capacidadeSurpresinha(mod('DG1/5', 5, 2))).toBe(300);
    expect(capacidadeSurpresinha(mod('GCOMB', 5, 1))).toBe(300);
    expect(capacidadeSurpresinha(mod('BIL', 4))).toBe(0);
    expect(capacidadeSurpresinha(mod('GINST', 2))).toBe(25);
    expect(capacidadeSurpresinha(mod('DINST', 2))).toBe(100);
  });
});
