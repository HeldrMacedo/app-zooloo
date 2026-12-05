/** Contrato de `ResultadoRestService::recentes` (ver docs/references/backend-zooloo.md). */

/** Um prêmio. No JB `numero` é a milhar (4 dígitos) com grupo; nos jogos de dezenas, grupo `null`. */
export interface NumeroSorteado {
  posicao: number;
  numero: string;
  grupo: number | null;
  grupo_descricao: string | null;
}

export interface ResultadoSorteio {
  sorteio_id: number;
  sorteio_numero: number;
  data_sorteio: string;
  hora_sorteio: string | null;
  extracao_id: number;
  extracao_descricao: string;
  /** Sorteio da extração instantânea (um por item vendido). */
  instantanea?: boolean;
  numeros: NumeroSorteado[];
}

export interface ResultadosResponse {
  /** Dia consultado (AAAA-MM-DD). */
  data: string;
  /** Hoje no servidor (fuso São Paulo): último dia consultável. */
  hoje: string;
  /** Primeiro dia consultável (hoje − 30). */
  data_minima: string;
  resultados: ResultadoSorteio[];
}
