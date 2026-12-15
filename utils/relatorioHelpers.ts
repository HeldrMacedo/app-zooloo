import type { ResumoCaixaResponse } from '@/types/relatorio';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { COLUNAS_CUPOM, MARCA_SEGUNDA_VIA, divisor } from '@/utils/comprovante';
import { formatarDataBR } from '@/utils/datasSorteio';

export type TipoRelatorio = 'caixa' | 'movimento' | 'comissao' | 'fechamento';

/** "Rótulo ........ R$ 1,00" em exatamente `colunas` colunas (rótulo é cortado se preciso). */
export function linhaValor(rotulo: string, valor: string, colunas: number = COLUNAS_CUPOM): string {
  const espaco = colunas - valor.length - 1;
  return `${rotulo.slice(0, Math.max(0, espaco)).padEnd(espaco)} ${valor}`;
}

export function rotuloPeriodo(dataInicio: string, dataFim: string): string {
  const ini = formatarDataBR(dataInicio);
  return dataInicio === dataFim ? ini : `${ini} a ${formatarDataBR(dataFim)}`;
}

const TITULOS: Record<TipoRelatorio, string> = {
  caixa: 'CAIXA',
  movimento: 'MOVIMENTO',
  comissao: 'COMISSÃO',
  fechamento: 'FECHAMENTO DO DIA',
};

/** Layout ESC/POS dos relatórios. Só formata o que o backend devolveu — nada é recalculado. */
export function gerarLinhasRelatorio(
  tipo: TipoRelatorio,
  r: ResumoCaixaResponse,
  opcoes: {
    fechadoEm?: string | null;
    /** Reimpressão do fechamento: marca 2ª via e a hora em que foi impressa ("AAAA-MM-DD HH:MM:SS"). */
    reimpressaoEm?: string;
  } = {},
): string[] {
  const exibeComissao = r.exibe_comissao === 'S';
  const comissao = r.total_comissao === null ? '-' : formatarMoeda(r.total_comissao);
  const linhas: string[] = [
    `ZOOLOO - ${TITULOS[tipo]}`,
    ...(opcoes.reimpressaoEm ? [MARCA_SEGUNDA_VIA] : []),
    `Período: ${rotuloPeriodo(r.data_inicio, r.data_fim)}`,
    `Operador: ${(r.vendedor_nome || 'OPERADOR').toUpperCase()}`.slice(0, COLUNAS_CUPOM),
    ...(opcoes.fechadoEm ? [`Fechado em: ${formatarDataHora(opcoes.fechadoEm)}`] : []),
    ...(opcoes.reimpressaoEm ? [`Reimpresso em: ${formatarDataHora(opcoes.reimpressaoEm)}`] : []),
    divisor(),
  ];

  if (tipo === 'caixa' || tipo === 'fechamento') {
    linhas.push(linhaValor(`Bilhetes (${r.qtde_bilhetes})`, formatarMoeda(r.total_vendido)));
    linhas.push(linhaValor(`Cancelados (${r.qtde_cancelados})`, formatarMoeda(r.total_cancelado)));
    linhas.push(linhaValor('Líquido', formatarMoeda(r.total_liquido)));
    linhas.push(linhaValor('Prêmios pagos', formatarMoeda(r.total_premios_pagos)));
    if (exibeComissao) linhas.push(linhaValor('Comissão', comissao));
    linhas.push(divisor());
    linhas.push(linhaValor('SALDO', formatarMoeda(r.saldo_liquido)));
  } else if (tipo === 'movimento') {
    linhas.push('POR EXTRAÇÃO');
    r.por_extracao.forEach((e) =>
      linhas.push(linhaValor(`${e.extracao_descricao} (${e.qtde_bilhetes})`, formatarMoeda(e.total_vendido))),
    );
    linhas.push(divisor());
    linhas.push('POR MODALIDADE');
    r.por_modalidade.forEach((m) =>
      linhas.push(linhaValor(`${m.sigla} ${m.modalidade} (${m.qtde_bilhetes})`, formatarMoeda(m.total_vendido))),
    );
    linhas.push(divisor());
    linhas.push(linhaValor('Líquido', formatarMoeda(r.total_liquido)));
  } else {
    linhas.push(linhaValor('Vendido', formatarMoeda(r.total_vendido)));
    linhas.push(linhaValor('Cancelado', formatarMoeda(r.total_cancelado)));
    linhas.push(divisor());
    linhas.push(exibeComissao ? linhaValor('COMISSÃO', comissao) : 'Comissão não habilitada');
  }

  linhas.push(divisor());
  return linhas;
}
