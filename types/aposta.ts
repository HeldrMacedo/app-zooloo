import type { MeioPagamento } from '@/types/pagamento';
import type { NumeroSorteado } from '@/types/resultado';

export interface PalpiteCotado {
  palpite: string;
  /** Percentual aplicado ao prêmio pela trigger (`premio * cotacao / 100`). */
  cotacao: number;
  /**
   * Sigla da modalidade cujo `cfg_palpite_cotado` vale: a própria, ou `M`/`C`/`D` nos jogos
   * compostos (MC, MCD, CD, MI, CI, MCI), que a trigger expande nas modalidades base.
   */
  componente?: string;
}

export interface Modalidade {
  id: number;
  nome: string;
  sigla: string;
  digitos: number;
  ativa?: boolean;
  modalidade_id?: number;
  jogo_id?: number;
  filtro_banca?: number;
  apresentacao?: string;
  abreviacao?: string;
  tamanho_max?: number;
  qtd_colocacao_premio?: number;
  multiplicador?: number;
  ordem?: number;
  ativo?: string | boolean;
  palpites_cotados?: PalpiteCotado[];
  /** Quininha/Seninha/Lotinha: quantas dezenas marcar (`cad_modalidade.multiplicador`). */
  qtd_dezenas?: number;
  /** Quininha/Seninha/Lotinha: cartela de 01 até este número. */
  qtd_dezenas_grade?: number;
  /** Prêmio por R$ 1 ao acertar todas as sorteadas (o "paga N x" da modalidade). */
  multiplicador_colocacao_01?: number;
  /** Jogos instantâneos: colocação máxima (de 1 até este prêmio). */
  qtd_premios?: number;
  /** Palpites por aposta no JB e no instantâneo (`null` = sem limite). */
  qtd_max_palpites?: number | null;
}

/** Como a banca mostra o resultado da venda instantânea: N pule direto, C cartas, A cartas com revelação. */
export type ModoResultadoInstantaneo = 'N' | 'C' | 'A';

/** Jogo oferecido na Home (`ModalidadeRestService::jogos`). */
export interface JogoDisponivel {
  /** 1 = Jogo do Bicho, 2 = Quininha, 3 = Seninha, 4 = Lotinha, 5 = Mod. Instantânea. */
  filtro_banca: number;
  sigla: string;
  nome: string;
  /** Só no `filtro_banca` 5 (`cfg_parametros.modo_resultado_instantaneo`). */
  modo_resultado?: ModoResultadoInstantaneo;
}

export interface ApostaItem {
  id_interno: string; // ID gerado localmente (ex: uuid) para controle no carrinho
  /** Jogo do item (`filtro_banca`). Ausente = Jogo do Bicho (itens e vendas pendentes antigos). */
  filtro_banca?: number;
  modalidade: Modalidade;
  palpites: string[]; // Array de strings com os palpites (ex: ['1234'])
  colocacao_inicial: number;
  colocacao_final: number;
  valor_palpite: number;
  total_item: number; // Calculado localmente para UX
  bitT_rateado: boolean; // false = 'Por Cada', true = 'Rateado'
}

export interface Extracao {
  sorteio_id: number;
  extracao_id: number;
  descricao: string;
  descricao_mobile: string;
  hora_limite: string;
  /** Colocação final máxima aceita no JB comum; ausente no backend antigo = sem restrição. */
  premiacao_maxima?: number;
  selecionada?: boolean; // Controle na UI do Preview
}

export interface JogoPayload {
  /** Ausente no rateio e no jogo instantâneo (o backend cria o sorteio do item na gravação). */
  sorteio_id?: number;
  /** Extrações entre as quais o servidor divide o valor do item, no lugar de `sorteio_id`. */
  ratear_sorteios?: number[];
  modalidade_id: number;
  palpites: string[];
  colocacao_inicial: number;
  colocacao_final: number;
  valor_palpite: number;
  rateado: boolean; // true = valor dividido entre as colocações; false = 'Por Cada'
}

export interface BilheteRegistroPayload {
  data: {
    terminal_id: number;
    /** Uma por tentativa de venda: o reenvio com a mesma chave devolve o bilhete já gravado. */
    chave_idempotencia?: string;
    /** Dono da venda, posto no envio: outro vendedor autenticado recebe 409 e nada é gravado nele. */
    vendedor_esperado?: number;
    /** Ausente (venda pendente antiga) = dinheiro. */
    meio_pagamento?: MeioPagamento;
    nome_cliente?: string;
    fone_cliente?: string;
    jogos: JogoPayload[];
  };
}

export interface SorteioDetalhe {
  jb_sorteio_id: number;
  sorteio_id: number;
  sorteio_numero?: number;
  data_sorteio?: string;
  extracao_descricao: string;
  modalidade_id: number;
  modalidade_apresentacao: string;
  modalidade_sigla?: string;
  palpites: string[];
  colocao_inicial: number;
  colocao_final: number;
  valor_palpites: number; // valor de uma aposta numa colocação (base do prêmio)
  total_sorteio: number; // valor cobrado pelo item
  sorteado?: string;
  sorteado_valor?: number;
  sorteado_pago?: string;
  previsao_premio?: number;
  /** Item da extração instantânea (sorteado na venda). */
  instantanea?: boolean;
  /** Prêmios sorteados (mesmo formato dos resultados); `[]` enquanto o sorteio não sai. */
  numeros_sorteados?: NumeroSorteado[];
  sorteado_colocacao?: string;
}

/** Textos do pule vindos de `cfg_parametros`. Valores em string decimal ("5.00"). */
export interface PuleParametros {
  /** Vazio quando a banca não preencheu o nome. */
  nome_banca: string;
  dias_reclamacao: number;
  /** `null`: brinde desligado, sem valor ou bilhete instantâneo. */
  milhar_brinde: { valor_minimo: string; valor_premio: string } | null;
}

export interface BilheteRegistroResponse {
  jb_id: number;
  bilhete_numero: number;
  string_autorizacao: string;
  total_bilhete: number;
  data_hora: string;
  vendedor_nome: string;
  area_descricao?: string;
  /** O backend devolve `null` quando a venda não informou cliente. */
  nome_cliente?: string | null;
  fone_cliente?: string | null;
  terminal_id?: number | string;
  sorteios?: SorteioDetalhe[];
  /** Soma dos prêmios dos itens (`sorteado_valor`), calculada pelo backend. */
  premio_total?: number;
  /** Ausente em backend antigo = dinheiro. */
  meio_pagamento?: MeioPagamento;
  cancelado?: 'S' | 'N';
  /** Ausente em backend antigo e em venda pendente gravada antes da atualização. */
  pule?: PuleParametros | null;
  /** Só no `registrar`: `true` = a chave já tinha bilhete gravado (nada novo foi criado). */
  reenvio?: boolean;
}

/**
 * Contrato dos params do fluxo de aposta (modalidades → palpites → premios).
 *
 * Todos os valores são `string` porque o Expo Router serializa params na URL.
 * Use os helpers de `@/utils/routeParams` para converter com segurança.
 */
/**
 * `type` (nao `interface`) porque o Expo Router exige compatibilidade com
 * `UnknownOutputParams` (`Record<string, string | string[]>`), e interfaces nao
 * ganham index signature implicita em TypeScript.
 *
 * Os valores sao `string | string[]`: o router devolve array quando a mesma
 * chave aparece repetida na URL. Use os helpers de `@/utils/routeParams`.
 */
export type PalpitesRouteParams = {
  modalidadeId: string | string[];
  modalidadeNome: string | string[];
  modalidadeSigla: string | string[];
  /** `int_jogo.tamanho_max`: tamanho do palpite (invertidas: máximo; duque/terno: com os "x"). */
  digitos: string | string[];
  /** `int_jogo.qtd_colocacao_premio` (duque = 2, terno = 3). */
  qtdColocacao?: string | string[];
  /** Lista JSON de `PalpiteCotado` vinda de `ModalidadeRestService::listar` (aviso; cotação 0 recusa o palpite). */
  palpitesCotados?: string | string[];
  /** `filtro_banca` do jogo (ausente = 1, Jogo do Bicho; 5 = instantâneo). */
  filtroBanca?: string | string[];
  /** Instantâneo: colocação máxima (`cad_modalidade.qtd_premios`). */
  qtdPremios?: string | string[];
  /** Palpites por aposta (`qtd_max_palpites`); ausente = sem limite. */
  maxPalpites?: string | string[];
};

export type PremiosRouteParams = PalpitesRouteParams & {
  /** Array de palpites serializado como JSON. */
  palpites: string | string[];
};

/** Situação aceita por `BilheteRestService::lista`. `premiados` o backend ainda ignora (tech-debt). */
export type SituacaoBilhete = 'todos' | 'ativos' | 'cancelados' | 'premiados';

/** Item de `BilheteRestService::lista` (`cancelado`: 'S' | 'N'). */
export interface BilheteResumo {
  jb_id: number;
  bilhete_numero: number;
  data_hora: string;
  total_bilhete: number;
  comissao_valor: number | null;
  cancelado: 'S' | 'N';
  string_autorizacao: string;
  sorteios_ids: string | null;
  nome_cliente: string | null;
}

export interface BilheteListaResponse {
  total: number;
  pagina: number;
  por_pagina: number;
  bilhetes: BilheteResumo[];
}

/** Resposta de `BilheteRestService::detalhe` (mesmo formato do `registrar`, mais situação). */
export interface BilheteDetalheResponse extends BilheteRegistroResponse {
  cancelado: 'S' | 'N';
  /** Quantas vezes o bilhete já foi reimpresso (já inclui esta, se `reimprimir=1`). */
  reimpressao: number;
}

/**
 * Item de `BilheteRestService::repetir` (formato 2): a aposta como foi digitada. Bilhete antigo, sem esses
 * dados, volta `rateado` com o `valor_palpite` que cobra o mesmo da venda original.
 */
export interface ItemRepeticao {
  modalidade_id: number;
  filtro_banca: number;
  palpites: string[];
  colocacao_inicial: number;
  colocacao_final: number;
  valor_palpite: number;
  rateado: boolean;
  /** Só com `ratear_extracoes`: valor por palpite de uma extração, para vender como `rateado` sem dividir. */
  valor_por_extracao?: number | null;
}

export interface BilheteRepeticaoResponse {
  jb_id: number;
  /** Todos os itens foram divididos entre as mesmas extrações: `valor_palpite` é o valor a dividir. */
  ratear_extracoes?: boolean;
  /** Limites de hoje sobre `valor_por_extracao`: mostrar quando a divisão não cabe no carrinho. */
  avisos_sem_divisao?: string[];
  /** Ocorrências do bilhete: a cópia em outra extração não conta, itens iguais legítimos sim. */
  itens: ItemRepeticao[];
  /** Itens de modalidade inativa que ficaram de fora. */
  ignorados: number;
  /** Perdas de fidelidade para mostrar antes de vender de novo. Ausente em backend antigo. */
  avisos?: string[];
}

/** Resposta de `BilheteRestService::resolverPendencia`. */
export type RespostaPendencia =
  | { estado: 'confirmada'; bilhete: BilheteRegistroResponse }
  /** Sem bilhete, e a chave não pode mais ser gravada. */
  | { estado: 'descartada' };

/** Erro de um jogo do payload na pré-validação (`indice` = posição em `data.jogos`). */
export interface ErroValidacaoJogo {
  indice: number;
  sorteio_id: number;
  modalidade_id: number;
  mensagem: string;
}

/** Resposta de `BilheteRestService::validar`: as regras do `registrar`, sem gravar. */
export interface BilheteValidacaoResponse {
  valido: boolean;
  /** Soma dos jogos válidos. */
  total_bilhete: number;
  /** Erro que vale para o bilhete todo (terminal, dia fechado, limite de venda). */
  erro_geral: string | null;
  erros: ErroValidacaoJogo[];
}

export interface BilheteCancelamentoResponse {
  jb_id: number;
  cancelado: boolean;
  data_cancelamento: string;
}
