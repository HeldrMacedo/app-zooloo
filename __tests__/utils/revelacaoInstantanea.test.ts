import type { BilheteRegistroResponse, SorteioDetalhe } from '@/types/aposta';
import {
  acelerar,
  avancarFase,
  colocacoesPremiadas,
  destaquePorSigla,
  deveRevelar,
  faseAtual,
  fasesDaCarta,
  inicioRevelacao,
  montarRoteiro,
  partesDoNumero,
  proximoItem,
  somDaFase,
  travasDosDigitos,
  voltasDaCarta,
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
    for (const v of ['0', '', null, undefined, 'abc', '1abc', ',', '-1']) {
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
  it('falha em qualquer item ou no prêmio: não revela', () => {
    for (const modo of ['C', 'A'] as const) {
      expect(deveRevelar(bilhete([item(), item({ numeros_sorteados: [] })]), modo)).toBe(false);
      expect(deveRevelar(bilhete([item({ colocao_final: 5, numeros_sorteados: numeros(3) })]), modo)).toBe(false);
      expect(deveRevelar(bilhete([item()], null), modo)).toBe(false);
    }
  });
  it('N, desconhecido, bilhete JB ou sem números não revelam', () => {
    expect(deveRevelar(inst, 'N')).toBe(false);
    expect(deveRevelar(inst, 'X' as never)).toBe(false);
    expect(deveRevelar(bilhete([item({ instantanea: false })]), 'A')).toBe(false);
    expect(deveRevelar(bilhete([item({ numeros_sorteados: [] })]), 'A')).toBe(false);
  });
});

describe('fases da carta', () => {
  it('cartas comuns ~2,6 s; 1º prêmio mais longo, com suspense', () => {
    const comum = fasesDaCarta(3);
    expect(comum.map((f) => f.fase)).toEqual(['verso', 'girando', 'bicho', 'rolando', 'aberta']);
    expect(comum.reduce((s, f) => s + f.ms, 0)).toBe(2600);
    const primeiro = fasesDaCarta(1);
    expect(primeiro.map((f) => f.fase)).toEqual(['suspense', 'verso', 'girando', 'bicho', 'rolando', 'aberta']);
    expect(primeiro.reduce((s, f) => s + f.ms, 0)).toBe(4550);
    expect(voltasDaCarta(3)).toBe(2);
    expect(voltasDaCarta(1)).toBe(3);
  });
});

describe('travasDosDigitos', () => {
  const rolando = (posicao: number) => fasesDaCarta(posicao).find((f) => f.fase === 'rolando')!.ms;

  it('da esquerda para a direita, 120 ms entre dígitos nas cartas comuns', () => {
    expect(travasDosDigitos(3)).toEqual([300, 420, 540, 660]);
  });

  it('1º prêmio: 250 ms entre dígitos e suspense maior no último', () => {
    expect(travasDosDigitos(1)).toEqual([300, 550, 800, 1210]);
  });

  it('todos travam antes de a fase acabar', () => {
    for (const posicao of [1, 2, 3, 4, 5]) expect(Math.max(...travasDosDigitos(posicao))).toBeLessThan(rolando(posicao));
  });
});

describe('navegação', () => {
  const dois = montarRoteiro(bilhete([item({ numeros_sorteados: numeros(2) }), item({ numeros_sorteados: numeros(1) })]));

  it('modo A começa na primeira fase da primeira carta; C no resumo', () => {
    expect(inicioRevelacao('A')).toEqual({ tela: 'cartas', item: 0, carta: 0, fase: 0 });
    expect(inicioRevelacao('C')).toEqual({ tela: 'resumo', item: 0, carta: 0, fase: 0 });
  });

  it('avança fase, depois carta, depois resumo do item', () => {
    let p = inicioRevelacao('A');
    for (let i = 0; i < 4; i++) p = avancarFase(p, dois);
    expect(p).toEqual({ tela: 'cartas', item: 0, carta: 0, fase: 4 });
    expect(faseAtual(p, dois)).toBe('aberta');
    p = avancarFase(p, dois);
    expect(p).toEqual({ tela: 'cartas', item: 0, carta: 1, fase: 0 });
    expect(faseAtual(p, dois)).toBe('suspense'); // carta 1 do item = 1º prêmio
    for (let i = 0; i < 6; i++) p = avancarFase(p, dois);
    expect(p).toEqual({ tela: 'resumo', item: 0, carta: 1, fase: 0 });
    expect(faseAtual(p, dois)).toBeNull();
    expect(avancarFase(p, dois)).toBe(p);
  });

  it('acelerar leva a carta atual para aberta', () => {
    const p = acelerar(inicioRevelacao('A'), dois);
    expect(faseAtual(p, dois)).toBe('aberta');
    const resumo = { tela: 'resumo' as const, item: 0, carta: 0, fase: 0 };
    expect(acelerar(resumo, dois)).toBe(resumo);
  });

  it('acelerar numa carta já aberta devolve o mesmo passo (toque repetido não reinicia o timer)', () => {
    const p = acelerar(inicioRevelacao('A'), dois);
    expect(acelerar(p, dois)).toBe(p);
  });

  it('próximo item: cartas no A, resumo no C, fechamento no fim', () => {
    const resumo = { tela: 'resumo' as const, item: 0, carta: 1, fase: 0 };
    expect(proximoItem(resumo, dois, 'A')).toEqual({ tela: 'cartas', item: 1, carta: 0, fase: 0 });
    expect(proximoItem(resumo, dois, 'C')).toEqual({ tela: 'resumo', item: 1, carta: 0, fase: 0 });
    expect(proximoItem({ ...resumo, item: 1 }, dois, 'A')).toEqual({ tela: 'fechamento', item: 1, carta: 0, fase: 0 });
  });
});

describe('somDaFase', () => {
  const carta = { posicao: 3, numero: '1234', numeroValido: true, grupo: 1, grupoDescricao: 'Avestruz', premiada: false };
  it('mapeia cada fase', () => {
    expect(somDaFase('verso', carta)).toBeNull();
    expect(somDaFase('bicho', carta)).toBeNull();
    expect(somDaFase('girando', carta)).toBe('giro');
    expect(somDaFase('rolando', carta)).toBe('tique');
    // O clack já saiu em cada dígito; o número sem rolagem não tem trava e soa ao abrir.
    expect(somDaFase('aberta', carta)).toBeNull();
    expect(somDaFase('rolando', { ...carta, numeroValido: false })).toBeNull();
    expect(somDaFase('aberta', { ...carta, numeroValido: false })).toBe('trava');
    expect(somDaFase('aberta', { ...carta, premiada: true })).toBe('acerto');
    expect(somDaFase('suspense', { ...carta, posicao: 1 })).toBe('rufar');
    expect(somDaFase('aberta', { ...carta, posicao: 1 })).toBe('fanfarra');
    expect(somDaFase('aberta', { ...carta, posicao: 1, premiada: true })).toBe('acerto');
  });
});
