/** Helpers puros de exibição/filtro da consulta de bilhetes (nunca autoritativos). */
import { somarDias } from '@/utils/resultadoHelpers';

export type PeriodoBilhetes = 'hoje' | '7dias' | '30dias';

const DIAS_DO_PERIODO: Record<PeriodoBilhetes, number> = { hoje: 1, '7dias': 7, '30dias': 30 };

const doisDigitos = (n: number) => String(n).padStart(2, '0');

const paraIso = (d: Date) =>
  `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;

/** Intervalo AAAA-MM-DD (dia local do aparelho) terminando em `referencia`, inclusive. */
export function intervaloDoPeriodo(periodo: PeriodoBilhetes, referencia: Date = new Date()) {
  const inicio = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());
  inicio.setDate(inicio.getDate() - (DIAS_DO_PERIODO[periodo] - 1));
  return { dataInicio: paraIso(inicio), dataFim: paraIso(referencia) };
}

/** Máximo de dias da faixa livre, contando as duas pontas. */
const FAIXA_MAX_DIAS = 31;

/** Mensagem de erro da faixa AAAA-MM-DD escolhida no calendário, ou `null` se ela serve. */
export function validarFaixa(inicio: string, fim: string, hoje: string): string | null {
  if (fim < inicio) return 'A data final não pode ser anterior à inicial.';
  if (fim > hoje) return 'Escolha datas até hoje.';
  if (fim > somarDias(inicio, FAIXA_MAX_DIAS - 1)) return `Escolha no máximo ${FAIXA_MAX_DIAS} dias.`;
  return null;
}

export function temMaisPaginas(r: { total: number; pagina: number; por_pagina: number }): boolean {
  return r.pagina * r.por_pagina < r.total;
}

/**
 * Acrescenta a próxima página sem repetir bilhetes. A paginação do backend é por OFFSET:
 * uma venda nova entre duas páginas desloca a janela e o último item volta na página seguinte.
 */
export function acrescentarSemRepetir<T extends { jb_id: number }>(atual: T[], novos: T[]): T[] {
  const vistos = new Set(atual.map((b) => b.jb_id));
  return [...atual, ...novos.filter((b) => !vistos.has(b.jb_id))];
}

/** 1234.5 -> "R$ 1.234,50"; -5 -> "-R$ 5,00". Só formata: o valor vem pronto do backend. */
export function formatarMoeda(valor: number): string {
  const [inteiro, centavos] = Math.abs(valor).toFixed(2).split('.');
  const milhares = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const negativo = valor < 0 && `${inteiro}${centavos}` !== '000';
  return `${negativo ? '-' : ''}R$ ${milhares},${centavos}`;
}

/** Campo de valor em reais: só dígitos e uma vírgula, até 2 casas ("1.555" -> "1,55"). */
export function limparValorDigitado(texto: string): string {
  const [inteiro, ...resto] = texto.replace(/[^0-9,.]/g, '').replace(/\./g, ',').split(',');
  return resto.length === 0 ? inteiro : `${inteiro},${resto.join('').slice(0, 2)}`;
}

/** "2026-11-29 10:05:33" -> "29/11/2026 10:05". Formato desconhecido volta como veio. */
export function formatarDataHora(valor: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(valor);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : valor;
}
