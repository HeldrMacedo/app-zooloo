/** Linha de `por_extracao` de `CaixaRestService::resumo`. */
export interface ResumoExtracao {
  extracao_id: number;
  extracao_descricao: string;
  qtde_bilhetes: number;
  total_vendido: number;
}

/** Linha de `por_modalidade` de `CaixaRestService::resumo`. */
export interface ResumoModalidade {
  modalidade_id: number;
  modalidade: string;
  sigla: string;
  qtde_bilhetes: number;
  total_vendido: number;
}

/** Resposta de `CaixaRestService::resumo` (todos os valores vêm calculados do backend). */
export interface ResumoCaixaResponse {
  /** Igual a `data_inicio` (contrato antigo). */
  data: string;
  data_inicio: string;
  data_fim: string;
  vendedor_id: number;
  vendedor_nome: string;
  /** `S` mostra comissão ao vendedor; `N` esconde. */
  exibe_comissao: 'S' | 'N';
  qtde_bilhetes: number;
  qtde_cancelados: number;
  total_vendido: number;
  total_cancelado: number;
  total_liquido: number;
  /** Pago no Pix, direto na conta da banca: fora do saldo. Ausente em fechamento antigo. */
  total_pix?: number;
  total_dinheiro?: number;
  /** `null` quando `exibe_comissao` não é `S`. */
  total_comissao: number | null;
  total_premios_pagos: number;
  saldo_liquido: number;
  por_extracao: ResumoExtracao[];
  por_modalidade: ResumoModalidade[];
}

/**
 * Resposta de `FechamentoDiaRestService::situacao` / `fechar`. `resumo` vem sempre em `fechar` e,
 * em `situacao`, só com o dia fechado: é o retrato gravado no fechamento (não um recálculo).
 */
export interface FechamentoDiaResponse {
  /** AAAA-MM-DD (hoje no backend). */
  data: string;
  fechado: boolean;
  /** "AAAA-MM-DD HH:MM:SS"; `null` com o dia aberto. */
  fechado_em: string | null;
  /** Em `fechar`: o dia já estava fechado antes (ex.: outro terminal). Em `situacao`: = `fechado`. */
  ja_fechado: boolean;
  resumo?: ResumoCaixaResponse;
}
