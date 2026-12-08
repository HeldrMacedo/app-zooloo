import type { BilheteRegistroResponse, SorteioDetalhe } from '@/types/aposta';
import {
  colocacoesPremiadas,
  destaquePorSigla,
  deveRevelar,
  montarRoteiro,
  partesDoNumero,
} from '@/utils/revelacaoInstantanea';

const numeros = (qtd: number) =>
  Array.from({ length: qtd }, (_, i) => ({
    posicao: i + 1,
    numero: String(1000 + i * 1111).padStart(4, '0'),
    grupo: i + 1,
    grupo_descricao: `Bicho ${i + 1}`,
  }));

const item = (extra: Partial<SorteioDetalhe> = {}): SorteioDetalhe => ({
  jb_sorteio_id: 1,
  sorteio_id: 10,
  extracao_descricao: 'INSTANTÂNEA',
  modalidade_id: 22,
  modalidade_apresentacao: 'Milhar Instantânea',
  modalidade_sigla: 'MINST',
  palpites: ['2545', '6545'],
  colocao_inicial: 1,
  colocao_final: 1,
  valor_palpites: 1,
  total_sorteio: 2,
  instantanea: true,
  numeros_sorteados: numeros(5),
  sorteado_colocacao: '0',
  ...extra,
});

const bilhete = (sorteios: SorteioDetalhe[], premio_total: unknown = 0): BilheteRegistroResponse =>
  ({
    jb_id: 1, bilhete_numero: 1, string_autorizacao: 'X', total_bilhete: 2,
    data_hora: '', vendedor_nome: '', sorteios, premio_total,
  }) as BilheteRegistroResponse;

describe('colocacoesPremiadas', () => {
  it('lê a lista da apuração', () => {
    expect([...colocacoesPremiadas('1')]).toEqual([1]);
    expect([...colocacoesPremiadas('1,3')]).toEqual([1, 3]);
    expect([...colocacoesPremiadas(' 2 , 5 ')]).toEqual([2, 5]);
  });
  it('0, vazio, nulo e lixo = nenhuma', () => {
    for (const v of ['0', '', null, undefined, 'abc', ',', '-1']) {
      expect(colocacoesPremiadas(v as string).size).toBe(0);
    }
  });
});

describe('destaquePorSigla e partesDoNumero', () => {
  it('destaca a parte apostada', () => {
    expect(destaquePorSigla('MINST')).toBe('milhar');
    expect(destaquePorSigla('CINST')).toBe('centena');
    expect(destaquePorSigla('DINST')).toBe('dezena');
    expect(destaquePorSigla('GINST')).toBe('grupo');
    expect(destaquePorSigla(undefined)).toBe('milhar');
    expect(partesDoNumero('2545', 'milhar')).toEqual({ antes: '', marcado: '2545' });
    expect(partesDoNumero('2545', 'centena')).toEqual({ antes: '2', marcado: '545' });
    expect(partesDoNumero('2545', 'dezena')).toEqual({ antes: '25', marcado: '45' });
    expect(partesDoNumero('2545', 'grupo')).toEqual({ antes: '2545', marcado: '' });
  });
});

describe('montarRoteiro', () => {
  it('só itens instantâneos, cartas do 5º ao 1º, premiadas pela apuração', () => {
    const jb = item({ instantanea: false, modalidade_sigla: 'M' });
    const r = montarRoteiro(bilhete([jb, item({ sorteado_colocacao: '1,3' })], 12.5));
    expect(r.itens).toHaveLength(1);
    const [it] = r.itens;
    expect(it.modalidade).toBe('Milhar Instantânea');
    expect(it.palpites).toEqual(['2545', '6545']);
    expect(it.destaque).toBe('milhar');
    expect(it.cartas.map((c) => c.posicao)).toEqual([5, 4, 3, 2, 1]);
    expect(it.cartas.filter((c) => c.premiada).map((c) => c.posicao)).toEqual([3, 1]);
    expect(it.cartas[4]).toEqual({
      posicao: 1, numero: '1000', numeroValido: true, grupo: 1, grupoDescricao: 'Bicho 1', premiada: true,
    });
    expect(r).toMatchObject({ premioTotal: 12.5, ganhou: true });
  });

  it('uma carta só (qtd_premios 1)', () => {
    const r = montarRoteiro(bilhete([item({ numeros_sorteados: numeros(1) })]));
    expect(r.itens[0].cartas.map((c) => c.posicao)).toEqual([1]);
  });

  it('item sem números fica de fora; os outros seguem', () => {
    const r = montarRoteiro(
      bilhete([item({ numeros_sorteados: [] }), item({ numeros_sorteados: undefined }), item({ modalidade_sigla: 'GINST' })]),
    );
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].destaque).toBe('grupo');
  });

  it('número fora do formato não rola', () => {
    const r = montarRoteiro(bilhete([item({ numeros_sorteados: [{ posicao: 1, numero: '12a', grupo: null, grupo_descricao: null }] })]));
    expect(r.itens[0].cartas[0]).toMatchObject({ numero: '12a', numeroValido: false, grupo: null });
  });

  it('desfecho só pelo premio_total (string do PHP, ausente, zero)', () => {
    expect(montarRoteiro(bilhete([item()], '12.50'))).toMatchObject({ premioTotal: 12.5, ganhou: true });
    expect(montarRoteiro(bilhete([item({ sorteado_colocacao: '1' })], 0))).toMatchObject({ premioTotal: 0, ganhou: false });
    expect(montarRoteiro(bilhete([item()], undefined))).toMatchObject({ premioTotal: 0, ganhou: false });
    expect(montarRoteiro(bilhete([item()], 'lixo'))).toMatchObject({ premioTotal: 0, ganhou: false });
  });

  it('bilhete sem sorteios', () => {
    expect(montarRoteiro(bilhete(undefined as never)).itens).toEqual([]);
  });
});

describe('deveRevelar', () => {
  const inst = bilhete([item()]);
  it('C e A revelam bilhete instantâneo com números', () => {
    expect(deveRevelar(inst, 'C')).toBe(true);
    expect(deveRevelar(inst, 'A')).toBe(true);
  });
  it('N, desconhecido, bilhete JB ou sem números não revelam', () => {
    expect(deveRevelar(inst, 'N')).toBe(false);
    expect(deveRevelar(inst, 'X' as never)).toBe(false);
    expect(deveRevelar(bilhete([item({ instantanea: false })]), 'A')).toBe(false);
    expect(deveRevelar(bilhete([item({ numeros_sorteados: [] })]), 'A')).toBe(false);
  });
});
