export type TipoLancamento = 'coleta' | 'pagamento';

/** Ponto de `ColetaRestService::saldos`. Todos os valores vêm calculados do backend. */
export interface SaldoPonto {
  vendedor_id: number;
  nome: string;
  saldo_dia: number;
  acertado_dia: number;
  saldo_atual: number;
  /** `coleta` se o ponto deve ao coletor, `pagamento` se o coletor deve ao ponto, `null` se zerado. */
  tipo_sugerido: TipoLancamento | null;
  ultima_venda: string | null;
}

export interface TotaisSaldos {
  qtd_pontos: number;
  saldo_dia: number;
  acertado_dia: number;
  saldo_atual: number;
  a_coletar: number;
  a_pagar: number;
}

export interface SaldosResponse {
  data: string;
  /** Início da coleta (`YYYY-MM-DD`): o saldo só soma a partir daqui. `null` = todo o histórico. */
  saldo_desde: string | null;
  pontos: SaldoPonto[];
  totais: TotaisSaldos;
}

/** Recibo de um lançamento (`lancar` e itens de `lancamentos`). */
export interface ReciboColeta {
  lancamento_id: number;
  vendedor_id: number;
  vendedor_nome: string;
  tipo: TipoLancamento;
  valor: number;
  observacao: string | null;
  data_hora: string;
  coletor_id: number;
  coletor_nome: string;
  /** Saldo do ponto depois do lote; `null` nas listagens. */
  saldo_atual: number | null;
  /** `true` = a chave já existia; nada foi gravado de novo. */
  repetido: boolean;
}

export interface LancamentoColeta extends ReciboColeta {
  permite_exclusao: boolean;
}

export interface LancamentosResponse {
  data: string;
  lancamentos: LancamentoColeta[];
  totais: { quantidade: number; coleta: number; pagamento: number };
}

/** Item enviado em `lancar`. `chave` identifica o lançamento (idempotência). */
export interface NovoLancamento {
  chave: string;
  vendedor_id: number;
  tipo: TipoLancamento;
  valor: number;
  observacao?: string;
}

export interface LancarResponse {
  lancamentos: ReciboColeta[];
}

/** Perfil do coletor devolvido no login (`coletor`); `null` = usuário não é coletor. */
export interface ColetorPayload {
  coletor_id: number;
  nome: string;
  area_id: number | null;
  /** Sem uso; vai sair do login (B08 do backend). */
  outras_areas?: string;
}
