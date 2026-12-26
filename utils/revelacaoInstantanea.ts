import type {
  BilheteRegistroResponse,
  ModoResultadoInstantaneo,
  SorteioDetalhe,
} from '@/types/aposta';
import { bilheteInstantaneo, falhaResultado } from '@/utils/jogoInstantaneo';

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

/**
 * Revela só a venda instantânea com o resultado inteiro, nos modos C e A. Não é um type predicate: o
 * resultado também depende do `bilhete`, então "falso" não garante que `modo` não seja
 * `ModoRevelacao` — narrow `modo` à parte no call site (`modo === 'C' || modo === 'A'`).
 */
export const deveRevelar = (bilhete: BilheteRegistroResponse, modo: ModoResultadoInstantaneo): boolean =>
  (modo === 'C' || modo === 'A') && bilheteInstantaneo(bilhete) && !falhaResultado(bilhete);

export type FaseCarta = 'suspense' | 'verso' | 'girando' | 'bicho' | 'rolando' | 'aberta';

const FASES_COMUM: { fase: FaseCarta; ms: number }[] = [
  { fase: 'verso', ms: 300 },
  { fase: 'girando', ms: 900 },
  { fase: 'bicho', ms: 300 },
  { fase: 'rolando', ms: 700 },
  { fase: 'aberta', ms: 400 },
];

/** 1º prêmio: escurece com rufar, gira mais devagar e trava os dígitos com mais suspense. */
const FASES_PRIMEIRO: { fase: FaseCarta; ms: number }[] = [
  { fase: 'suspense', ms: 800 },
  { fase: 'verso', ms: 300 },
  { fase: 'girando', ms: 1500 },
  { fase: 'bicho', ms: 300 },
  { fase: 'rolando', ms: 1250 },
  { fase: 'aberta', ms: 400 },
];

export const fasesDaCarta = (posicao: number) => (posicao === 1 ? FASES_PRIMEIRO : FASES_COMUM);

/**
 * Quando cada dígito trava, em ms desde o início de 'rolando', da esquerda para a direita. Todos
 * rolam desde o início; a trava e o som usam estes mesmos instantes. No 1º prêmio, o último dígito
 * segue sozinho (suspense). Precisa caber na fase 'rolando'.
 */
const TRAVAS_COMUM = [300, 420, 540, 660];
const TRAVAS_PRIMEIRO = [300, 550, 800, 1210];

export const travasDosDigitos = (posicao: number): number[] => (posicao === 1 ? TRAVAS_PRIMEIRO : TRAVAS_COMUM);

export const voltasDaCarta = (posicao: number): number => (posicao === 1 ? 3 : 2);

export type TelaRevelacao = 'cartas' | 'resumo' | 'fechamento';

/** Onde a revelação está: item, carta (índice em `cartas`) e fase (índice em `fasesDaCarta`). */
export interface PassoRevelacao {
  tela: TelaRevelacao;
  item: number;
  carta: number;
  fase: number;
}

export const inicioRevelacao = (modo: ModoRevelacao): PassoRevelacao => ({
  tela: modo === 'A' ? 'cartas' : 'resumo',
  item: 0,
  carta: 0,
  fase: 0,
});

const cartaDoPasso = (p: PassoRevelacao, roteiro: RoteiroRevelacao): CartaRevelacao | undefined =>
  roteiro.itens[p.item]?.cartas[p.carta];

export const faseAtual = (p: PassoRevelacao, roteiro: RoteiroRevelacao): FaseCarta | null => {
  const carta = cartaDoPasso(p, roteiro);
  if (p.tela !== 'cartas' || !carta) return null;
  return fasesDaCarta(carta.posicao)[p.fase].fase;
};

/** Tique do timer: próxima fase; depois da última, próxima carta; depois da última carta, resumo. */
export const avancarFase = (p: PassoRevelacao, roteiro: RoteiroRevelacao): PassoRevelacao => {
  const carta = cartaDoPasso(p, roteiro);
  if (p.tela !== 'cartas' || !carta) return p;
  if (p.fase < fasesDaCarta(carta.posicao).length - 1) return { ...p, fase: p.fase + 1 };
  if (p.carta < roteiro.itens[p.item].cartas.length - 1) return { ...p, carta: p.carta + 1, fase: 0 };
  return { ...p, tela: 'resumo', fase: 0 };
};

/** Toque na tela: a carta atual vai direto para aberta. */
export const acelerar = (p: PassoRevelacao, roteiro: RoteiroRevelacao): PassoRevelacao => {
  const carta = cartaDoPasso(p, roteiro);
  const ultimaFase = carta ? fasesDaCarta(carta.posicao).length - 1 : 0;
  if (p.tela !== 'cartas' || !carta || p.fase === ultimaFase) return p;
  return { ...p, fase: ultimaFase };
};

/** Botão do resumo: próximo item ou fechamento. */
export const proximoItem = (p: PassoRevelacao, roteiro: RoteiroRevelacao, modo: ModoRevelacao): PassoRevelacao =>
  p.item < roteiro.itens.length - 1
    ? { ...inicioRevelacao(modo), item: p.item + 1 }
    : { tela: 'fechamento', item: p.item, carta: 0, fase: 0 };

export type Som = 'giro' | 'tique' | 'trava' | 'acerto' | 'rufar' | 'fanfarra' | 'vitoria' | 'neutro';

/** Som ao entrar na fase; o clack de cada dígito sai em `travasDosDigitos`. Carta premiada fecha com acerto (inclusive a do 1º). */
export const somDaFase = (fase: FaseCarta, carta: CartaRevelacao): Som | null => {
  switch (fase) {
    case 'suspense':
      return 'rufar';
    case 'girando':
      return 'giro';
    case 'rolando':
      return carta.numeroValido ? 'tique' : null;
    case 'aberta':
      if (carta.premiada) return 'acerto';
      if (carta.posicao === 1) return 'fanfarra';
      return carta.numeroValido ? null : 'trava';
    default:
      return null;
  }
};
