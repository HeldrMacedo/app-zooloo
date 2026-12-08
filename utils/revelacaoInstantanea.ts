import type {
  BilheteRegistroResponse,
  ModoResultadoInstantaneo,
  SorteioDetalhe,
} from '@/types/aposta';
import { bilheteInstantaneo } from '@/utils/jogoInstantaneo';

/**
 * Revelação em cartas do resultado instantâneo. O app só encena o que o backend devolveu no
 * `registrar`: números sorteados, colocações premiadas (`sorteado_colocacao`) e `premio_total`.
 * Nada aqui sorteia, compara palpite ou calcula prêmio.
 * Spec: docs/design-docs/2026-12-08-revelacao-cartas-instantaneo.md
 */

export type ModoRevelacao = 'C' | 'A';

/** Parte do número que a modalidade aposta (só apresentação). */
export type Destaque = 'milhar' | 'centena' | 'dezena' | 'grupo';

export interface CartaRevelacao {
  posicao: number;
  numero: string;
  /** Quatro dígitos: pode rolar como slot. Fora disso, mostra como veio. */
  numeroValido: boolean;
  grupo: number | null;
  grupoDescricao: string | null;
  premiada: boolean;
}

export interface ItemRevelacao {
  modalidade: string;
  sigla: string;
  palpites: string[];
  destaque: Destaque;
  /** Do 5º ao 1º. */
  cartas: CartaRevelacao[];
}

export interface RoteiroRevelacao {
  itens: ItemRevelacao[];
  premioTotal: number;
  ganhou: boolean;
}

/** `sorteado_colocacao` da apuração ("1,3"); '0', vazio ou lixo = nenhuma. */
export const colocacoesPremiadas = (texto?: string | null): Set<number> =>
  new Set(
    String(texto ?? '')
      .split(',')
      .map((p) => Number.parseInt(p.trim(), 10))
      .filter((n) => Number.isInteger(n) && n > 0),
  );

const DESTAQUE_POR_SIGLA: Record<string, Destaque> = {
  MINST: 'milhar',
  CINST: 'centena',
  DINST: 'dezena',
  GINST: 'grupo',
};

export const destaquePorSigla = (sigla?: string): Destaque => DESTAQUE_POR_SIGLA[sigla ?? ''] ?? 'milhar';

const DIGITOS_MARCADOS: Record<Destaque, number> = { milhar: 4, centena: 3, dezena: 2, grupo: 0 };

/** Divide o número para marcar a parte apostada: "2545" + centena = "2" e "545". */
export const partesDoNumero = (numero: string, destaque: Destaque): { antes: string; marcado: string } => {
  const qtd = DIGITOS_MARCADOS[destaque];
  if (qtd === 0) return { antes: numero, marcado: '' };
  return { antes: numero.slice(0, Math.max(0, numero.length - qtd)), marcado: numero.slice(-qtd) };
};

const montarItem = (s: SorteioDetalhe): ItemRevelacao => {
  const premiadas = colocacoesPremiadas(s.sorteado_colocacao);
  const cartas = [...(s.numeros_sorteados ?? [])]
    .sort((a, b) => b.posicao - a.posicao)
    .map((n) => ({
      posicao: n.posicao,
      numero: String(n.numero),
      numeroValido: /^\d{4}$/.test(String(n.numero)),
      grupo: n.grupo ?? null,
      grupoDescricao: n.grupo_descricao ?? null,
      premiada: premiadas.has(n.posicao),
    }));
  return {
    modalidade: s.modalidade_apresentacao,
    sigla: s.modalidade_sigla ?? '',
    palpites: s.palpites ?? [],
    destaque: destaquePorSigla(s.modalidade_sigla),
    cartas,
  };
};

export const montarRoteiro = (bilhete: BilheteRegistroResponse): RoteiroRevelacao => {
  const itens = (bilhete.sorteios ?? [])
    .filter((s) => s.instantanea === true && (s.numeros_sorteados?.length ?? 0) > 0)
    .map(montarItem);
  const premio = Number(bilhete.premio_total);
  const premioTotal = Number.isFinite(premio) ? premio : 0;
  return { itens, premioTotal, ganhou: premioTotal > 0 };
};

/** Revela só a venda instantânea com números, nos modos C e A. */
export const deveRevelar = (
  bilhete: BilheteRegistroResponse,
  modo: ModoResultadoInstantaneo,
): modo is ModoRevelacao =>
  (modo === 'C' || modo === 'A') && bilheteInstantaneo(bilhete) && montarRoteiro(bilhete).itens.length > 0;
