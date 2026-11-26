import {
  formatarEntradaPalpite,
  regraDaModalidade,
  totalDigitosPalpite,
  validarPalpite,
} from '../../utils/palpiteRegras';

const mod = (sigla: string, digitos: number, qtdColocacao = 1) =>
  regraDaModalidade({ sigla, digitos, qtd_colocacao_premio: qtdColocacao });

describe('regraDaModalidade', () => {
  it('milhar, centena, dezena e combinadas de tamanho fixo', () => {
    expect(mod('M', 4)).toMatchObject({ tipo: 'fixo', minDigitos: 4, maxDigitos: 4 });
    expect(mod('C', 3)).toMatchObject({ tipo: 'fixo', minDigitos: 3, maxDigitos: 3 });
    expect(mod('D', 2)).toMatchObject({ tipo: 'fixo', minDigitos: 2, maxDigitos: 2 });
    expect(mod('MC', 4)).toMatchObject({ tipo: 'fixo', minDigitos: 4 });
    expect(mod('MCD', 4)).toMatchObject({ tipo: 'fixo', minDigitos: 4 });
    expect(mod('CD', 3)).toMatchObject({ tipo: 'fixo', minDigitos: 3 });
    expect(mod('MBP', 4)).toMatchObject({ tipo: 'fixo', minDigitos: 4 });
  });

  it('grupo aceita 01 a 25', () => {
    expect(mod('G', 2)).toMatchObject({ tipo: 'grupo', minDigitos: 2, maxDigitos: 2 });
  });

  it('invertidas têm tamanho variável até tamanho_max', () => {
    expect(mod('MI', 10)).toMatchObject({ tipo: 'invertida', minDigitos: 4, maxDigitos: 10 });
    expect(mod('CI', 10)).toMatchObject({ tipo: 'invertida', minDigitos: 3, maxDigitos: 10 });
    expect(mod('MCI', 10)).toMatchObject({ tipo: 'invertida', minDigitos: 4, maxDigitos: 10 });
  });

  it('duque e terno viram combinação de dezenas ou grupos separados por x', () => {
    expect(mod('DG1/5', 5, 2)).toMatchObject({ tipo: 'combinacao', partes: 2, faixa: 'grupo' });
    expect(mod('TG1/5', 8, 3)).toMatchObject({ tipo: 'combinacao', partes: 3, faixa: 'grupo' });
    expect(mod('DD', 5, 2)).toMatchObject({ tipo: 'combinacao', partes: 2, faixa: 'dezena' });
    expect(mod('TD', 8, 3)).toMatchObject({ tipo: 'combinacao', partes: 3, faixa: 'dezena' });
    expect(mod('PS', 5, 2)).toMatchObject({ tipo: 'combinacao', partes: 2, faixa: 'grupo' });
    // "3 na linha" vem com qtd_colocacao_premio = 1; o tamanho define as partes.
    expect(mod('DD3Li', 5, 1)).toMatchObject({ tipo: 'combinacao', partes: 2, faixa: 'dezena' });
  });

  it('combinação tem janela de colocação fixa lida da sigla, padrão 1º ao 5º', () => {
    expect(mod('DG1/5', 5, 2).janela).toEqual({ inicial: 1, final: 5 });
    expect(mod('DG1/2', 5, 2).janela).toEqual({ inicial: 1, final: 2 });
    expect(mod('TG1/10', 8, 3).janela).toEqual({ inicial: 1, final: 10 });
    expect(mod('DD', 5, 2).janela).toEqual({ inicial: 1, final: 5 });
    expect(mod('M', 4).janela).toBeNull();
  });

  it('milhar instantânea, bilhetinho e sigla desconhecida não são suportadas', () => {
    expect(mod('MINST', 4).tipo).toBe('nao_suportada');
    expect(mod('BIL', 3).tipo).toBe('nao_suportada');
    expect(mod('XYZ', 0).tipo).toBe('nao_suportada');
  });
});

describe('totalDigitosPalpite', () => {
  it('conta os dígitos que fecham um palpite', () => {
    expect(totalDigitosPalpite(mod('M', 4))).toBe(4);
    expect(totalDigitosPalpite(mod('TG1/5', 8, 3))).toBe(6);
    expect(totalDigitosPalpite(mod('MI', 10))).toBe(10);
  });
});

describe('formatarEntradaPalpite', () => {
  it('remove o que não é dígito e corta no máximo', () => {
    expect(formatarEntradaPalpite('12a3456', mod('M', 4))).toBe('1234');
  });

  it('insere x entre as partes da combinação', () => {
    expect(formatarEntradaPalpite('0', mod('DG1/5', 5, 2))).toBe('0');
    expect(formatarEntradaPalpite('051', mod('DG1/5', 5, 2))).toBe('05x1');
    expect(formatarEntradaPalpite('05x12', mod('DG1/5', 5, 2))).toBe('05x12');
    expect(formatarEntradaPalpite('0512249', mod('TG1/5', 8, 3))).toBe('05x12x24');
  });
});

describe('validarPalpite', () => {
  it('fixo exige exatamente os dígitos', () => {
    expect(validarPalpite('1234', mod('M', 4))).toBeNull();
    expect(validarPalpite('123', mod('M', 4))).toMatch(/4 dígitos/);
  });

  it('grupo fora de 01 a 25 é inválido', () => {
    expect(validarPalpite('01', mod('G', 2))).toBeNull();
    expect(validarPalpite('25', mod('G', 2))).toBeNull();
    expect(validarPalpite('00', mod('G', 2))).toMatch(/01 a 25/);
    expect(validarPalpite('26', mod('G', 2))).toMatch(/01 a 25/);
  });

  it('invertida aceita entre o mínimo e o máximo de dígitos', () => {
    expect(validarPalpite('1234', mod('MI', 10))).toBeNull();
    expect(validarPalpite('12345', mod('MI', 10))).toBeNull();
    expect(validarPalpite('123', mod('MI', 10))).toMatch(/4 a 10 dígitos/);
    expect(validarPalpite('123', mod('CI', 10))).toBeNull();
  });

  it('combinação valida cada parte e não aceita parte repetida', () => {
    expect(validarPalpite('05x12', mod('DG1/5', 5, 2))).toBeNull();
    expect(validarPalpite('76x81', mod('DD', 5, 2))).toBeNull();
    expect(validarPalpite('05x30', mod('DG1/5', 5, 2))).toMatch(/01 a 25/);
    expect(validarPalpite('05x05', mod('DG1/5', 5, 2))).toMatch(/repetid/);
    expect(validarPalpite('05x1', mod('DG1/5', 5, 2))).toMatch(/2 números/);
  });

  it('modalidade não suportada nunca valida', () => {
    expect(validarPalpite('1234', mod('MINST', 4))).toMatch(/não disponível/);
  });
});
