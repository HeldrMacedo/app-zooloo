import type { ResumoCaixaResponse } from '@/types/relatorio';
import { formatarDataHora, formatarMoeda } from '@/utils/bilheteHelpers';
import { COLUNAS_CUPOM, MARCA_SEGUNDA_VIA, divisor, quebrarTexto } from '@/utils/comprovante';
import { formatarDataBR } from '@/utils/datasSorteio';

export type TipoRelatorio = 'caixa' | 'movimento' | 'comissao' | 'fechamento';

/** Rótulo à esquerda e valor à direita na mesma linha; se não couberem, o valor desce para a linha de baixo. */
export function linhasValor(rotulo: string, valor: string, colunas: number = COLUNAS_CUPOM): string[] {
  return rotulo.length + 1 + valor.length <= colunas
    ? [rotulo + valor.padStart(colunas - rotulo.length)]
    : [...quebrarTexto(rotulo, colunas), valor.padStart(colunas)];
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
    /** Largura da impressora; sem ela, `COLUNAS_CUPOM`. */
    colunas?: number;
  } = {},
): string[] {
  const colunas = opcoes.colunas ?? COLUNAS_CUPOM;
  const valor = (rotulo: string, texto: string) => linhasValor(rotulo, texto, colunas);
  const exibeComissao = r.exibe_comissao === 'S';
  const comissao = r.total_comissao === null ? '-' : formatarMoeda(r.total_comissao);
  const linhas: string[] = [
    `ZOOLOO - ${TITULOS[tipo]}`,
    ...(opcoes.reimpressaoEm ? [MARCA_SEGUNDA_VIA] : []),
    `Período: ${rotuloPeriodo(r.data_inicio, r.data_fim)}`,
    `Operador: ${(r.vendedor_nome || 'OPERADOR').toUpperCase()}`,
    ...(opcoes.fechadoEm ? [`Fechado em: ${formatarDataHora(opcoes.fechadoEm)}`] : []),
    ...(opcoes.reimpressaoEm ? [`Reimpresso em: ${formatarDataHora(opcoes.reimpressaoEm)}`] : []),
    divisor(colunas),
  ];

  if (tipo === 'caixa' || tipo === 'fechamento') {
    linhas.push(...valor(`Bilhetes (${r.qtde_bilhetes})`, formatarMoeda(r.total_vendido)));
    linhas.push(...valor(`Cancelados (${r.qtde_cancelados})`, formatarMoeda(r.total_cancelado)));
    linhas.push(...valor('Líquido', formatarMoeda(r.total_liquido)));
    if (r.total_pix) linhas.push(...valor('Pix (banca)', formatarMoeda(r.total_pix)));
    linhas.push(...valor('Prêmios pagos', formatarMoeda(r.total_premios_pagos)));
    if (exibeComissao) linhas.push(...valor('Comissão', comissao));
    linhas.push(divisor(colunas));
    linhas.push(...valor('SALDO', formatarMoeda(r.saldo_liquido)));
  } else if (tipo === 'movimento') {
    linhas.push('POR EXTRAÇÃO');
    r.por_extracao.forEach((e) =>
      linhas.push(...valor(`${e.extracao_descricao} (${e.qtde_bilhetes})`, formatarMoeda(e.total_vendido))),
    );
    linhas.push(divisor(colunas));
    linhas.push('POR MODALIDADE');
    r.por_modalidade.forEach((m) =>
      linhas.push(...valor(`${m.sigla} ${m.modalidade} (${m.qtde_bilhetes})`, formatarMoeda(m.total_vendido))),
    );
    linhas.push(divisor(colunas));
    linhas.push(...valor('Líquido', formatarMoeda(r.total_liquido)));
  } else {
    linhas.push(...valor('Vendido', formatarMoeda(r.total_vendido)));
    linhas.push(...valor('Cancelado', formatarMoeda(r.total_cancelado)));
    linhas.push(divisor(colunas));
    linhas.push(...(exibeComissao ? valor('COMISSÃO', comissao) : ['Comissão não habilitada']));
  }

  linhas.push(divisor(colunas));
  return linhas.flatMap((l) => quebrarTexto(l, colunas));
}
