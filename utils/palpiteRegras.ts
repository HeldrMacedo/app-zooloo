import type { PalpiteCotado } from '@/types/aposta';

/**
 * Regras de entrada de palpite por modalidade do Jogo do Bicho (só UX; o servidor é autoritativo).
 * Espelho de `app/service/jb/PalpiteJb.php` do backend: divergência entre os dois é bug daqui.
 *
 * A regra sai de `int_jogo` (abreviação, tamanho_max, qtd_colocacao_premio), conferida contra
 * amostras reais do banco legado `jb` e a trigger `func_trg_mv_jb_sorteio_atualiza_palpites`.
 * Detalhes e exemplos em docs/product-specs/regras-jogo.md.
 */

export type TipoPalpite = 'fixo' | 'grupo' | 'invertida' | 'combinacao' | 'nao_suportada';
export type FaixaParte = 'grupo' | 'dezena';

export interface JanelaColocacao {
  inicial: number;
  final: number;
}

export interface RegraPalpite {
  tipo: TipoPalpite;
  /** Dígitos de um palpite (para combinação: de cada parte). */
  minDigitos: number;
  maxDigitos: number;
  /** Combinação: quantos grupos/dezenas formam o palpite (duque = 2, terno = 3). */
  partes: number;
  faixa: FaixaParte | null;
  /** Combinação: colocações fixas do jogo (ex.: DG1/5 = 1º ao 5º); o vendedor não escolhe. */
  janela: JanelaColocacao | null;
  /** Se a modalidade permite repetir grupos/dezenas no mesmo palpite (ex.: GCOMB, 3 linhas). */
  permiteRepetido: boolean;
}

export interface ModalidadeRegraInput {
  sigla: string;
  digitos: number;
  qtd_colocacao_premio?: number;
}

const SEPARADOR = 'x';
const JANELA_PADRAO: JanelaColocacao = { inicial: 1, final: 5 };

/** Mínimo de dígitos das invertidas: a trigger permuta 4 (milhar) ou 3 (centena) posições. */
const MIN_INVERTIDA: Record<string, number> = { MI: 4, CI: 3, MCI: 4 };

/** Siglas de tamanho fixo que a trigger fatia em `tamanho_max` caracteres. */
const FIXAS = new Set(['M', 'C', 'D', 'MC', 'MCD', 'CD', 'MB', 'MBP', 'MINST', 'CINST', 'DINST']);

/** Grupo de 01 a 25: o do JB e o instantâneo (`GINST`). */
const GRUPOS = new Set(['G', 'GINST']);

/**
 * Sem fluxo no app: bilhetinho está inativo; `PS` sem sufixo e `DDCOMB` não têm ramo em
 * `func_trg_mv_sorteio_regular` (nunca premiariam) e o backend recusa no `registrar`.
 */
const NAO_SUPORTADAS = new Set(['BIL', 'PS', 'DDCOMB']);

/** Combinações apuradas em um único número sorteado (`qtd_colocacao_premio = 1`): vendedor escolhe colocações. */
const SEM_JANELA_FIXA = new Set(['GCOMB', 'DD3LI', 'TD3LI']);

/** Teto de `digitos`, que pode vir de um link: o maior `tamanho_max` de `int_jogo` é 10. */
const TAMANHO_MAXIMO = 20;

const naoSuportada: RegraPalpite = {
  tipo: 'nao_suportada',
  minDigitos: 0,
  maxDigitos: 0,
  partes: 1,
  faixa: null,
  janela: null,
  permiteRepetido: false,
};

const janelaDaSigla = (sigla: string): JanelaColocacao => {
  const match = /1\/(\d+)$/.exec(sigla);
  const final = match ? Number(match[1]) : NaN;
  return final >= 1 && final <= 10 ? { inicial: 1, final } : JANELA_PADRAO;
};

export const regraDaModalidade = (modalidade: ModalidadeRegraInput): RegraPalpite => {
  const sigla = modalidade.sigla.trim().toUpperCase();
  const tamanho = modalidade.digitos;

  if (NAO_SUPORTADAS.has(sigla) || !Number.isInteger(tamanho) || tamanho <= 0 || tamanho > TAMANHO_MAXIMO) {
    return naoSuportada;
  }

  if (sigla in MIN_INVERTIDA) {
    return { ...naoSuportada, tipo: 'invertida', minDigitos: MIN_INVERTIDA[sigla], maxDigitos: tamanho };
  }

  if (GRUPOS.has(sigla)) {
    return { ...naoSuportada, tipo: 'grupo', minDigitos: 2, maxDigitos: 2, faixa: 'grupo' };
  }

  // Duque/terno: partes de 2 dígitos separadas por "x" (ex.: 05x12 = 5 caracteres, 05x12x24 = 8).
  if ((tamanho + 1) % 3 === 0 && tamanho >= 5) {
    const faixa: FaixaParte = /^(DG|TG|PS|GCOMB)/.test(sigla) ? 'grupo' : 'dezena';
    const temJanelaFixa = !SEM_JANELA_FIXA.has(sigla) && (modalidade.qtd_colocacao_premio ?? 2) > 1;
    const permiteRepetido = sigla === 'GCOMB' || /^(DD|TD)3L/.test(sigla);
    return {
      tipo: 'combinacao',
      minDigitos: 2,
      maxDigitos: 2,
      partes: (tamanho + 1) / 3,
      faixa,
      janela: temJanelaFixa ? janelaDaSigla(sigla) : null,
      permiteRepetido,
    };
  }

  if (FIXAS.has(sigla)) {
    return { ...naoSuportada, tipo: 'fixo', minDigitos: tamanho, maxDigitos: tamanho };
  }

  return naoSuportada;
};

/** Quantos dígitos fecham um palpite completo (sem contar o separador). */
export const totalDigitosPalpite = (regra: RegraPalpite): number =>
  regra.tipo === 'combinacao' ? regra.partes * regra.maxDigitos : regra.maxDigitos;

/** Limpa o texto digitado e, em combinações, insere o "x" entre as partes. */
export const formatarEntradaPalpite = (texto: string, regra: RegraPalpite): string => {
  const digitos = texto.replace(/\D/g, '').slice(0, totalDigitosPalpite(regra));
  if (regra.tipo !== 'combinacao') return digitos;

  const partes: string[] = [];
  for (let i = 0; i < digitos.length; i += regra.maxDigitos) {
    partes.push(digitos.slice(i, i + regra.maxDigitos));
  }
  return partes.join(SEPARADOR);
};

const parteNaFaixa = (parte: string, faixa: FaixaParte | null): boolean => {
  if (faixa !== 'grupo') return true;
  const n = Number(parte);
  return n >= 1 && n <= 25;
};

/** Retorna a mensagem de erro do palpite, ou null se ele é válido para a modalidade. */
export const validarPalpite = (palpite: string, regra: RegraPalpite): string | null => {
  switch (regra.tipo) {
    case 'nao_suportada':
      return 'Modalidade não disponível no app.';

    case 'fixo':
      return new RegExp(`^\\d{${regra.maxDigitos}}$`).test(palpite)
        ? null
        : `O palpite deve ter ${regra.maxDigitos} dígitos.`;

    case 'grupo':
      return /^\d{2}$/.test(palpite) && parteNaFaixa(palpite, 'grupo')
        ? null
        : 'O grupo deve ser de 01 a 25.';

    case 'invertida':
      return new RegExp(`^\\d{${regra.minDigitos},${regra.maxDigitos}}$`).test(palpite)
        ? null
        : `O palpite deve ter de ${regra.minDigitos} a ${regra.maxDigitos} dígitos.`;

    case 'combinacao': {
      const partes = palpite.split(SEPARADOR);
      const nome = regra.faixa === 'grupo' ? 'grupos' : 'dezenas';
      if (partes.length !== regra.partes || partes.some((p) => !/^\d{2}$/.test(p))) {
        return `Informe ${regra.partes} números de 2 dígitos (${nome}).`;
      }
      if (partes.some((p) => !parteNaFaixa(p, regra.faixa))) {
        return 'Cada grupo deve ser de 01 a 25.';
      }
      if (!regra.permiteRepetido && new Set(partes).size !== partes.length) {
        return `O palpite não pode ter ${nome} repetidos.`;
      }
      return null;
    }
  }
};

/** Dígitos de cada modalidade base usada pela trigger nos jogos compostos. */
const TAMANHO_COMPONENTE: Record<string, number> = { M: 4, C: 3, D: 2 };
const NOME_COMPONENTE: Record<string, string> = { M: 'milhar', C: 'centena', D: 'dezena' };
/** Compostas fatiadas pelo fim do palpite (MC 1234 = milhar 1234 + centena 234). */
const COMPOSTAS_FIXAS = new Set(['MC', 'MCD', 'CD']);
/** Invertidas: a trigger gera os arranjos de 4 (milhar) ou 3 (centena) dígitos do palpite. */
const COMPOSTAS_INVERTIDAS = new Set(['MI', 'CI', 'MCI']);

/** Se os dígitos de `alvo` cabem nos dígitos de `palpite` (cada dígito usado uma vez). */
const contemDigitos = (palpite: string, alvo: string): boolean => {
  const disponiveis = new Map<string, number>();
  for (const d of palpite) disponiveis.set(d, (disponiveis.get(d) ?? 0) + 1);
  for (const d of alvo) {
    const n = disponiveis.get(d) ?? 0;
    if (n === 0) return false;
    disponiveis.set(d, n - 1);
  }
  return true;
};

/**
 * Cotações (`cfg_palpite_cotado`) que a trigger aplicaria ao palpite. Nos jogos
 * compostos compara com a parte expandida: fim do palpite (MC/MCD/CD) ou arranjo dos dígitos
 * (MI/CI/MCI). Cotado sem `componente` (backend antigo) só casa em modalidade simples.
 */
export const buscarPalpitesCotados = (
  palpite: string,
  cotados: PalpiteCotado[],
  sigla: string,
): PalpiteCotado[] => {
  const limpo = palpite.trim();
  if (!limpo) return [];
  const modalidade = sigla.trim().toUpperCase();
  const composta = COMPOSTAS_FIXAS.has(modalidade) || COMPOSTAS_INVERTIDAS.has(modalidade);

  return cotados.filter((c) => {
    const alvo = c.palpite.trim();
    if (!composta) return alvo === limpo;

    const tamanho = TAMANHO_COMPONENTE[(c.componente ?? '').trim().toUpperCase()];
    if (!tamanho || alvo.length !== tamanho) return false;
    return COMPOSTAS_FIXAS.has(modalidade) ? limpo.slice(-tamanho) === alvo : contemDigitos(limpo, alvo);
  });
};

/** Cotação 0 nunca paga: motivo da recusa (texto do backend), ou `null` se o palpite pode ser vendido. */
export const palpiteIndisponivel = (
  palpite: string,
  cotados: PalpiteCotado[],
  sigla: string,
): string | null => {
  const zerado = buscarPalpitesCotados(palpite, cotados, sigla).find((c) => c.cotacao <= 0);
  return zerado ? `Número ${zerado.palpite.trim()} indisponível` : null;
};

/** Texto do aviso: "8765: prêmio pago a 50% do normal" ou "5678: milhar 8765 pago a 50% do normal". */
export const descreverPalpiteCotado = (palpite: string, cotado: PalpiteCotado): string => {
  const nome = NOME_COMPONENTE[(cotado.componente ?? '').trim().toUpperCase()];
  const alvo = cotado.palpite.trim();
  const parte = nome && alvo !== palpite.trim() ? `${nome} ${alvo} pago` : 'prêmio pago';
  return `${palpite.trim()}: ${parte} a ${cotado.cotacao}% do normal`;
};
