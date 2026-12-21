/** Resposta de `VendedorRestService::me` (vendedor ativo do usuário logado). */
export interface PerfilVendedor {
  vendedor_id: number;
  nome: string;
  area_id: number;
  area_descricao: string;
  coletor_id: number;
  comissao: number | null;
  limite_venda: number;
  tipo_limite: string | null;
  exibe_comissao: string;
  exibe_premiacao: string;
  pode_cancelar: string;
  pode_cancelar_tempo: string | null;
  pode_cancelar_qtde: number;
  pode_pagar: string;
  pode_pagar_outro: string;
  pode_reimprimir: string;
  pode_reimprimir_qtde: number;
  pode_reimprimir_tempo: string | null;
  treinamento: string;
}
