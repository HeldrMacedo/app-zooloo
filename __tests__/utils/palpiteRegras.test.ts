import {
  buscarPalpitesCotados,
  descreverPalpiteCotado,
  formatarEntradaPalpite,
  palpiteIndisponivel,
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
    expect(mod('PS1/2', 5, 2)).toMatchObject({ tipo: 'combinacao', partes: 2, faixa: 'grupo' });
    expect(mod('PS1/2', 5, 2).janela).toEqual({ inicial: 1, final: 2 });
    expect(mod('PS1/5', 5, 2).janela).toEqual({ inicial: 1, final: 5 });
    expect(mod('DD3L', 5, 2).janela).toEqual({ inicial: 1, final: 5 });
    expect(mod('TD3L', 8, 3).janela).toEqual({ inicial: 1, final: 5 });
    // GCOMB e "3 na linha" conferem dentro de um único número sorteado (qtd_colocacao_premio = 1).
    expect(mod('GCOMB', 5, 1)).toMatchObject({
      tipo: 'combinacao',
      partes: 2,
      faixa: 'grupo',
      janela: null,
      permiteRepetido: true,
    });
    expect(mod('DD3Li', 5, 1)).toMatchObject({
      tipo: 'combinacao',
      partes: 2,
      faixa: 'dezena',
      janela: null,
      permiteRepetido: true,
    });
    expect(mod('TD3Li', 8, 1)).toMatchObject({
      tipo: 'combinacao',
      partes: 3,
      faixa: 'dezena',
      janela: null,
      permiteRepetido: true,
    });
  });

  it('combinação tem janela de colocação fixa lida da sigla, padrão 1º ao 5º', () => {
    expect(mod('DG1/5', 5, 2).janela).toEqual({ inicial: 1, final: 5 });
    expect(mod('DG1/2', 5, 2).janela).toEqual({ inicial: 1, final: 2 });
    expect(mod('TG1/10', 8, 3).janela).toEqual({ inicial: 1, final: 10 });
    expect(mod('DD', 5, 2).janela).toEqual({ inicial: 1, final: 5 });
    expect(mod('M', 4).janela).toBeNull();
  });

  it('jogos instantâneos: milhar, centena e dezena fixas; grupo de 01 a 25', () => {
    expect(mod('MINST', 4)).toMatchObject({ tipo: 'fixo', minDigitos: 4, maxDigitos: 4, janela: null });
    expect(mod('CINST', 3)).toMatchObject({ tipo: 'fixo', minDigitos: 3, maxDigitos: 3 });
    expect(mod('DINST', 2)).toMatchObject({ tipo: 'fixo', minDigitos: 2, maxDigitos: 2 });
    expect(mod('GINST', 2)).toMatchObject({ tipo: 'grupo', minDigitos: 2, maxDigitos: 2, faixa: 'grupo' });
  });

  it('tamanho fora da faixa (link adulterado) não é suportado (A58)', () => {
    for (const sigla of ['M', 'MI', 'DG1/5']) {
      expect(mod(sigla, 21, 5).tipo).toBe('nao_suportada');
      expect(mod(sigla, 999_999_998, 5).tipo).toBe('nao_suportada');
    }
    expect(mod('MI', 10).maxDigitos).toBe(10);
  });

  it('bilhetinho e sigla desconhecida não são suportadas', () => {
    expect(mod('BIL', 4).tipo).toBe('nao_suportada');
    // Sem ramo em func_trg_mv_sorteio_regular: nunca premiariam.
    expect(mod('PS', 5, 2).tipo).toBe('nao_suportada');
    expect(mod('DDCOMB', 5, 2).tipo).toBe('nao_suportada');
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
    expect(validarPalpite('01x01', mod('GCOMB', 5, 1))).toBeNull();
    expect(validarPalpite('12x12', mod('DD3Li', 5, 1))).toBeNull();
    expect(validarPalpite('05x1', mod('DG1/5', 5, 2))).toMatch(/2 números/);
  });

  it('modalidade não suportada nunca valida', () => {
    expect(validarPalpite('1234', mod('BIL', 4))).toMatch(/não disponível/);
  });

  it('palpites das pules dos jogos instantâneos', () => {
    ['2545', '6545', '0000'].forEach((p) => expect(validarPalpite(p, mod('MINST', 4))).toBeNull());
    ['667', '498', '846'].forEach((p) => expect(validarPalpite(p, mod('CINST', 3))).toBeNull());
    ['85', '94'].forEach((p) => expect(validarPalpite(p, mod('DINST', 2))).toBeNull());
    expect(validarPalpite('15', mod('GINST', 2))).toBeNull();
    expect(validarPalpite('254', mod('MINST', 4))).toMatch(/4 dígitos/);
    expect(validarPalpite('26', mod('GINST', 2))).toMatch(/01 a 25/);
    expect(validarPalpite('5', mod('GINST', 2))).toMatch(/01 a 25/);
  });
});

describe('buscarPalpitesCotados', () => {
  const milhar = { palpite: '8765', cotacao: 50, componente: 'M' };
  const centena = { palpite: '765', cotacao: 40, componente: 'C' };
  const dezena = { palpite: '65', cotacao: 30, componente: 'D' };

  it('modalidade simples compara o palpite inteiro, ignorando espaços', () => {
    expect(buscarPalpitesCotados(' 8765 ', [milhar], 'M')).toEqual([milhar]);
    expect(buscarPalpitesCotados('', [milhar], 'M')).toEqual([]);
    expect(buscarPalpitesCotados('9999', [milhar], 'M')).toEqual([]);
    expect(buscarPalpitesCotados('22x07', [{ palpite: '22x07', cotacao: 50 }], 'DG1/5')).toHaveLength(1);
  });

  it('MC/MCD/CD comparam com o fim do palpite, por componente', () => {
    expect(buscarPalpitesCotados('8765', [milhar, centena], 'MC')).toEqual([milhar, centena]);
    expect(buscarPalpitesCotados('1765', [milhar, centena], 'MC')).toEqual([centena]);
    expect(buscarPalpitesCotados('1765', [milhar, centena, dezena], 'CD')).toEqual([centena, dezena]);
    expect(buscarPalpitesCotados('1765', [dezena], 'MCD')).toEqual([dezena]);
  });

  it('invertidas casam qualquer arranjo dos dígitos do palpite', () => {
    expect(buscarPalpitesCotados('5678', [milhar], 'MI')).toEqual([milhar]);
    expect(buscarPalpitesCotados('15678', [milhar, centena], 'MCI')).toEqual([milhar, centena]);
    expect(buscarPalpitesCotados('567', [centena], 'CI')).toEqual([centena]);
    // Cada dígito só pode ser usado uma vez.
    expect(buscarPalpitesCotados('1123', [{ palpite: '111', cotacao: 50, componente: 'C' }], 'CI')).toEqual([]);
    expect(buscarPalpitesCotados('5679', [milhar], 'MI')).toEqual([]);
  });

  it('composta ignora cotado sem componente (cadastrado na própria composta, backend antigo)', () => {
    expect(buscarPalpitesCotados('8765', [{ palpite: '8765', cotacao: 10 }], 'MC')).toEqual([]);
    expect(buscarPalpitesCotados('8765', [{ palpite: '8765', cotacao: 10 }], 'MI')).toEqual([]);
  });
});

describe('palpiteIndisponivel', () => {
  it('cotação 0 recusa com o texto do backend; outra cotação não', () => {
    expect(palpiteIndisponivel('1234', [{ palpite: '1234', cotacao: 0, componente: 'M' }], 'M')).toBe(
      'Número 1234 indisponível',
    );
    expect(palpiteIndisponivel('1234', [{ palpite: '1234', cotacao: 50, componente: 'M' }], 'M')).toBeNull();
    expect(palpiteIndisponivel('1234', [], 'M')).toBeNull();
  });

  it('nos compostos cita a parte a 0%, mesmo com outra parte paga', () => {
    const cotados = [
      { palpite: '6789', cotacao: 50, componente: 'M' },
      { palpite: '789', cotacao: 0, componente: 'C' },
    ];
    expect(palpiteIndisponivel('6789', cotados, 'MC')).toBe('Número 789 indisponível');
    expect(palpiteIndisponivel('9871', cotados, 'CI')).toBe('Número 789 indisponível');
    expect(palpiteIndisponivel('6780', cotados, 'MC')).toBeNull();
  });
});

describe('descreverPalpiteCotado', () => {
  it('mostra o percentual sem assumir redução e cita a parte expandida quando difere', () => {
    expect(descreverPalpiteCotado('8765', { palpite: '8765', cotacao: 50, componente: 'M' })).toBe(
      '8765: prêmio pago a 50% do normal',
    );
    expect(descreverPalpiteCotado('5678', { palpite: '8765', cotacao: 120, componente: 'M' })).toBe(
      '5678: milhar 8765 pago a 120% do normal',
    );
    expect(descreverPalpiteCotado('22x07', { palpite: '22x07', cotacao: 50 })).toBe(
      '22x07: prêmio pago a 50% do normal',
    );
  });
});
