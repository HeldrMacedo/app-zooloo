/** Contrato de `PremioRestService` (backend `PagamentoPremio`). Valores prontos do backend. */
export interface ItemPremio {
  jb_sorteio_id: number;
  /** AAAA-MM-DD */
  data_sorteio: string;
  extracao_descricao: string;
  modalidade_apresentacao: string;
  palpites: string[];
  sorteado_colocacao: string;
  sorteado_valor: number;
  pago: 'S' | 'N';
  /** AAAA-MM-DD HH:MM:SS; null em pagamentos antigos do painel */
  pago_em: string | null;
  /** AAAA-MM-DD: último dia para pagar */
  prazo_ate: string;
  expirado: boolean;
  /** Sorteio ainda não encerrado: fora do total, pago numa consulta posterior. */
  aguarda_encerramento: boolean;
}

export interface SituacaoPremio {
  jb_id: number;
  bilhete_numero: number;
  string_autorizacao: string;
  cancelado: string;
  itens: ItemPremio[];
  total_a_pagar: number;
  pode_pagar: boolean;
  /** Mensagem do backend quando `pode_pagar` é falso. */
  motivo: string | null;
  /** Hash opaco do que seria pago agora: o app só guarda e devolve em `pagar`. `null` se não dá para pagar. */
  versao_pagamento: string | null;
}

export type ItemPagoPremio = Omit<
  ItemPremio,
  'pago' | 'pago_em' | 'prazo_ate' | 'expirado' | 'aguarda_encerramento'
>;

export interface ComprovantePagamento {
  jb_id: number;
  bilhete_numero: number;
  string_autorizacao: string;
  vendedor_nome: string;
  itens: ItemPagoPremio[];
  total_pago: number;
  /** AAAA-MM-DD HH:MM:SS */
  pago_em: string;
  /** `true` = a chave já tinha pagamento gravado (retry); nada novo foi pago. */
  reenvio: boolean;
}
