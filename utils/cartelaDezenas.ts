/**
 * Cartela de Quininha, Seninha e Lotinha: o vendedor marca exatamente `qtd_dezenas` dezenas
 * (quantidade da modalidade) numa cartela de 01 a `qtd_dezenas_grade`. O backend revalida tudo
 * (`BilheteRestService::registrar`); aqui é só a UX da cartela.
 */

/** Jogos de dezenas por `filtro_banca` (1 = Jogo do Bicho fica de fora). */
export const JOGOS_DEZENAS: Record<number, { sigla: 'QUI' | 'SEN' | 'LOT'; nome: string }> = {
  2: { sigla: 'QUI', nome: 'Quininha' },
  3: { sigla: 'SEN', nome: 'Seninha' },
  4: { sigla: 'LOT', nome: 'Lotinha' },
};

export const ehJogoDezenas = (filtroBanca: number): boolean => filtroBanca in JOGOS_DEZENAS;

/** 5 -> '05': a apuração no banco compara texto, então a dezena vai sempre com 2 dígitos. */
export const formatarDezena = (n: number): string => String(n).padStart(2, '0');

const ordenar = (dezenas: string[]): string[] => [...dezenas].sort();

/** Marca ou desmarca a dezena. Com a cartela cheia (`limite`), só desmarca. */
export const alternarDezena = (marcadas: string[], dezena: string, limite: number): string[] => {
  if (marcadas.includes(dezena)) return marcadas.filter((d) => d !== dezena);
  if (marcadas.length >= limite) return marcadas;
  return ordenar([...marcadas, dezena]);
};

/** Ao trocar de modalidade: tira as dezenas fora da nova cartela e corta no novo limite. */
export const ajustarAModalidade = (marcadas: string[], qtd: number, grade: number): string[] =>
  marcadas.filter((d) => Number(d) <= grade).slice(0, qtd);

/** `qtd` dezenas distintas de 01 a `grade`, em ordem (Fisher–Yates parcial). */
export const sortearDezenas = (
  qtd: number,
  grade: number,
  aleatorio: () => number = Math.random,
): string[] => {
  const numeros = Array.from({ length: grade }, (_, i) => i + 1);
  const total = Math.min(qtd, grade);
  for (let i = 0; i < total; i++) {
    const j = i + Math.floor(aleatorio() * (grade - i));
    [numeros[i], numeros[j]] = [numeros[j], numeros[i]];
  }
  return ordenar(numeros.slice(0, total).map(formatarDezena));
};

/**
 * Até `qtdCartelas` cartelas sorteadas, sem repetir cartela. Se a cartela tem poucas combinações
 * possíveis, devolve as distintas que achou.
 */
export const gerarLote = (
  qtdCartelas: number,
  qtd: number,
  grade: number,
  aleatorio: () => number = Math.random,
): string[][] => {
  const cartelas = new Map<string, string[]>();
  const tentativas = qtdCartelas * 20;
  for (let i = 0; i < tentativas && cartelas.size < qtdCartelas; i++) {
    const cartela = sortearDezenas(qtd, grade, aleatorio);
    cartelas.set(cartela.join(','), cartela);
  }
  return [...cartelas.values()];
};

/**
 * Prêmio máximo da cartela (acertar todas as sorteadas): valor × `multiplicador_colocacao_01`.
 * É o mesmo valor que a trigger grava como previsão nesses jogos; só para exibir.
 */
export const possivelRetorno = (valor: number, premioMaximo: number): number =>
  valor > 0 && premioMaximo > 0 ? valor * premioMaximo : 0;
