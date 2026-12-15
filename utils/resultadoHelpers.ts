import type { NumeroSorteado, ResultadoSorteio, ResultadosResponse } from '@/types/resultado';
import { COLUNAS_CUPOM, divisor, quebrarTexto } from '@/utils/comprovante';
import { formatarDataBR } from '@/utils/datasSorteio';

const ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** '2026-12-01' + 1 -> '2026-12-02'. Conta em UTC: fuso e horário de verão do aparelho não mudam o dia. */
export function somarDias(iso: string, dias: number): string {
  const m = ISO_DATA.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dias));
  return d.toISOString().slice(0, 10);
}

/**
 * Extração em maiúsculas; o sorteio instantâneo (um por item vendido, `instantanea` do backend)
 * ganha " - INSTANTÂNEA", a não ser que a descrição já diga isso.
 */
export function rotuloExtracao(r: ResultadoSorteio): string {
  const descricao = (r.extracao_descricao || '').toUpperCase();
  return r.instantanea && !descricao.includes('INSTANT') ? `${descricao} - INSTANTÂNEA` : descricao;
}

/** Cabeçalho do sorteio: "000123 PB10:40" (número e extração, como na pule). */
export function linhaExtracao(r: ResultadoSorteio): string {
  const numero = String(r.sorteio_numero || 0).padStart(6, '0');
  return `${numero} ${rotuloExtracao(r)}`;
}

/** " 1º 5724  06 CABRA" no JB; " 1º 05" nos jogos de dezenas. Grupo e bicho vêm do backend. */
export function linhaPremio(n: NumeroSorteado): string {
  const posicao = `${String(n.posicao).padStart(2)}º`;
  if (n.grupo === null) return `${posicao} ${n.numero}`;
  const grupo = String(n.grupo).padStart(2, '0');
  return `${posicao} ${n.numero}  ${grupo} ${(n.grupo_descricao || '').toUpperCase()}`;
}

/**
 * Layout ESC/POS dos resultados do dia. Só formata o que o backend devolveu. `jogo` identifica no
 * cupom o jogo que não é o Jogo do Bicho.
 */
export function gerarLinhasResultados(r: ResultadosResponse, jogo?: string, colunas: number = COLUNAS_CUPOM): string[] {
  const linhas = ['ZOOLOO - RESULTADOS', ...(jogo ? [jogo.toUpperCase()] : []), `Data: ${formatarDataBR(r.data)}`, divisor(colunas)];
  if (r.resultados.length === 0) linhas.push('Nenhum resultado lançado.', divisor(colunas));
  r.resultados.forEach((s) => {
    linhas.push(linhaExtracao(s));
    s.numeros.forEach((n) => linhas.push(linhaPremio(n)));
    linhas.push(divisor(colunas));
  });
  return linhas.flatMap((l) => quebrarTexto(l, colunas));
}
