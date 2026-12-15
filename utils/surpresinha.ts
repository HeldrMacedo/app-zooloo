import type { RegraPalpite } from '@/utils/palpiteRegras';

/**
 * Surpresinha do Jogo do Bicho: palpites aleatórios no formato da modalidade. É só entrada de
 * dados (o vendedor ainda escolhe colocação e valor); o backend revalida tudo no `registrar`.
 * A cartela de Quininha/Seninha/Lotinha tem o próprio sorteio em `cartelaDezenas.ts`.
 */

/** Gerador em [0, 1): `Math.random` ou `aleatorioComSemente` nos testes. */
export type Aleatorio = () => number;

/** Gerador determinístico (mulberry32) para testes com semente fixa. */
export const aleatorioComSemente = (semente: number): Aleatorio => {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const inteiro = (aleatorio: Aleatorio, min: number, max: number): number =>
  min + Math.floor(aleatorio() * (max - min + 1));

const digitos = (aleatorio: Aleatorio, n: number): string =>
  Array.from({ length: n }, () => String(inteiro(aleatorio, 0, 9))).join('');

const doisDigitos = (n: number): string => String(n).padStart(2, '0');

const faixaDaParte = (regra: RegraPalpite): [number, number] => (regra.faixa === 'grupo' ? [1, 25] : [0, 99]);

const combinacoes = (n: number, k: number): number => {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return Math.round(r);
};

/** Quantos palpites distintos a surpresinha consegue gerar para a regra. */
export const capacidadeSurpresinha = (regra: RegraPalpite): number => {
  switch (regra.tipo) {
    case 'fixo':
      return 10 ** regra.maxDigitos;
    case 'invertida':
      return 10 ** regra.minDigitos;
    case 'grupo':
      return 25;
    case 'combinacao': {
      const [min, max] = faixaDaParte(regra);
      return combinacoes(max - min + 1, regra.partes);
    }
    default:
      return 0;
  }
};

const umPalpite = (regra: RegraPalpite, aleatorio: Aleatorio): string => {
  switch (regra.tipo) {
    case 'fixo':
      return digitos(aleatorio, regra.maxDigitos);
    // Invertida no tamanho mínimo: a milhar/centena que a trigger permuta.
    case 'invertida':
      return digitos(aleatorio, regra.minDigitos);
    case 'grupo':
      return doisDigitos(inteiro(aleatorio, 1, 25));
    case 'combinacao': {
      // Partes distintas e em ordem: vale também onde a modalidade aceita repetidas.
      const [min, max] = faixaDaParte(regra);
      const partes = new Set<number>();
      while (partes.size < regra.partes) partes.add(inteiro(aleatorio, min, max));
      return [...partes].sort((a, b) => a - b).map(doisDigitos).join('x');
    }
    default:
      return '';
  }
};

/**
 * Até `quantidade` palpites novos e distintos, fora de `existentes` e que `aceita` deixe passar
 * (ex.: número com cotação 0 não é vendido). Devolve menos quando a
 * modalidade não tem combinações livres suficientes; nenhum quando não tem fluxo no app.
 */
export const gerarSurpresinha = (
  regra: RegraPalpite,
  quantidade: number,
  aleatorio: Aleatorio = Math.random,
  existentes: string[] = [],
  aceita: (palpite: string) => boolean = () => true,
): string[] => {
  const usados = new Set(existentes);
  const livres = capacidadeSurpresinha(regra) - usados.size;
  const alvo = Math.min(Math.max(quantidade, 0), Math.max(livres, 0));
  const gerados: string[] = [];
  // Com poucas combinações livres o sorteio às cegas demora: limita as tentativas e, se
  // faltar, completa com os primeiros livres em ordem.
  for (let tentativa = 0; gerados.length < alvo && tentativa < alvo * 50; tentativa++) {
    const palpite = umPalpite(regra, aleatorio);
    if (!usados.has(palpite) && aceita(palpite)) {
      usados.add(palpite);
      gerados.push(palpite);
    }
  }
  if (gerados.length < alvo) {
    for (const palpite of todosOsPalpites(regra)) {
      if (gerados.length >= alvo) break;
      if (!usados.has(palpite) && aceita(palpite)) {
        usados.add(palpite);
        gerados.push(palpite);
      }
    }
  }
  return gerados;
};

/** Todos os palpites da regra, em ordem (só usado quando restam poucas combinações livres). */
function* todosOsPalpites(regra: RegraPalpite): Generator<string> {
  switch (regra.tipo) {
    case 'fixo':
    case 'invertida': {
      const n = regra.tipo === 'fixo' ? regra.maxDigitos : regra.minDigitos;
      for (let i = 0; i < 10 ** n; i++) yield String(i).padStart(n, '0');
      return;
    }
    case 'grupo':
      for (let g = 1; g <= 25; g++) yield doisDigitos(g);
      return;
    case 'combinacao': {
      const [min, max] = faixaDaParte(regra);
      const montar = function* (inicio: number, partes: number[]): Generator<string> {
        if (partes.length === regra.partes) {
          yield partes.map(doisDigitos).join('x');
          return;
        }
        for (let n = inicio; n <= max; n++) yield* montar(n + 1, [...partes, n]);
      };
      yield* montar(min, []);
      return;
    }
    default:
      return;
  }
}
