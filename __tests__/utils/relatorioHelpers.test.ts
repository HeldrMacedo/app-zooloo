import { COLUNAS_CUPOM } from '../../utils/comprovante';
import { gerarLinhasRelatorio, linhaValor, rotuloPeriodo } from '../../utils/relatorioHelpers';
import type { ResumoCaixaResponse } from '../../types/relatorio';

const resumo: ResumoCaixaResponse = {
  data: '2026-11-29',
  data_inicio: '2026-11-29',
  data_fim: '2026-11-29',
  vendedor_id: 1,
  vendedor_nome: 'Maria',
  exibe_comissao: 'S',
  qtde_bilhetes: 10,
  qtde_cancelados: 1,
  total_vendido: 200,
  total_cancelado: 20,
  total_liquido: 180,
  total_comissao: 30.5,
  total_premios_pagos: 50,
  saldo_liquido: 130,
  por_extracao: [{ extracao_id: 7, extracao_descricao: 'PTM', qtde_bilhetes: 4, total_vendido: 80 }],
  por_modalidade: [
    { modalidade_id: 3, modalidade: 'Milhar Brinde', sigla: 'MB', qtde_bilhetes: 3, total_vendido: 60 },
  ],
};

describe('linhaValor', () => {
  it('alinha rótulo à esquerda e valor à direita na largura do cupom', () => {
    const l = linhaValor('Vendas', 'R$ 200,00');
    expect(l).toHaveLength(COLUNAS_CUPOM);
    expect(l.startsWith('Vendas')).toBe(true);
    expect(l.endsWith('R$ 200,00')).toBe(true);
  });

  it('corta o rótulo quando não cabe, preservando o valor', () => {
    const l = linhaValor('X'.repeat(80), 'R$ 1,00');
    expect(l).toHaveLength(COLUNAS_CUPOM);
    expect(l.endsWith(' R$ 1,00')).toBe(true);
  });
});

describe('rotuloPeriodo', () => {
  it('dia único e intervalo', () => {
    expect(rotuloPeriodo('2026-11-29', '2026-11-29')).toBe('29/11/2026');
    expect(rotuloPeriodo('2026-11-23', '2026-11-29')).toBe('23/11/2026 a 29/11/2026');
  });
});

describe('gerarLinhasRelatorio', () => {
  it('caixa imprime só valores do backend, com comissão quando exibe_comissao = S', () => {
    const texto = gerarLinhasRelatorio('caixa', resumo).join('\n');
    expect(texto).toContain('CAIXA');
    expect(texto).toContain('R$ 200,00');
    expect(texto).toContain('R$ 130,00');
    expect(texto).toContain('R$ 30,50');
    expect(texto).toContain('MARIA');
  });

  it('caixa omite comissão quando exibe_comissao = N', () => {
    const texto = gerarLinhasRelatorio('caixa', { ...resumo, exibe_comissao: 'N' }).join('\n');
    expect(texto).not.toContain('R$ 30,50');
    expect(texto).not.toContain('Comissão');
  });

  it('movimento lista extrações e modalidades', () => {
    const texto = gerarLinhasRelatorio('movimento', resumo).join('\n');
    expect(texto).toContain('MOVIMENTO');
    expect(texto).toContain('PTM');
    expect(texto).toContain('MB');
    expect(texto).toContain('R$ 80,00');
    expect(texto).toContain('R$ 60,00');
  });

  it('comissão imprime total vendido e comissão', () => {
    const texto = gerarLinhasRelatorio('comissao', resumo).join('\n');
    expect(texto).toContain('COMISSÃO');
    expect(texto).toContain('R$ 30,50');
  });

  it('nenhuma linha passa da largura do cupom, nem com nome de operador longo', () => {
    const nomeLongo = { ...resumo, vendedor_nome: 'Maria '.repeat(20) };
    for (const r of [resumo, nomeLongo]) {
      for (const tipo of ['caixa', 'movimento', 'comissao', 'fechamento'] as const) {
        for (const l of gerarLinhasRelatorio(tipo, r, { fechadoEm: '2026-11-29 18:05:33', reimpressaoEm: '2026-11-30 08:00:00' })) {
          expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM);
        }
      }
    }
  });

  it('título do movimento não diz "do dia" (o período pode ser 7 ou 30 dias)', () => {
    const linhas = gerarLinhasRelatorio('movimento', { ...resumo, data_inicio: '2026-11-01' });
    expect(linhas[0]).toBe('ZOOLOO - MOVIMENTO');
    expect(linhas.join('\n')).toContain('Período: 01/11/2026 a 29/11/2026');
  });

  it('reimpressão do fechamento marca 2ª via e a hora da reimpressão', () => {
    const linhas = gerarLinhasRelatorio('fechamento', resumo, {
      fechadoEm: '2026-11-29 18:05:33',
      reimpressaoEm: '2026-11-29 19:10:00',
    });
    expect(linhas[1]).toBe('*** 2ª VIA ***');
    expect(linhas).toContain('Reimpresso em: 29/11/2026 19:10');
    expect(gerarLinhasRelatorio('fechamento', resumo, { fechadoEm: '2026-11-29 18:05:33' })).not.toContain(
      '*** 2ª VIA ***',
    );
  });

  it('fechamento imprime o saldo do dia e o instante do fechamento', () => {
    const linhas = gerarLinhasRelatorio('fechamento', resumo, { fechadoEm: '2026-11-29 18:05:33' });
    const texto = linhas.join('\n');
    expect(texto).toContain('ZOOLOO - FECHAMENTO DO DIA');
    expect(texto).toContain('Fechado em: 29/11/2026 18:05');
    expect(texto).toContain('R$ 130,00');
    expect(texto).toContain('R$ 200,00');
    for (const l of linhas) expect(l.length).toBeLessThanOrEqual(COLUNAS_CUPOM);
  });
});
