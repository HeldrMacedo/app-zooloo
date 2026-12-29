/** Dia e mês em quatro casas (28/12 vira 2 8 1 2), na hora local do aparelho. Só decoração: a venda usa a data do servidor. */
export function casasDaData(data: Date): string[] {
  const doisDigitos = (n: number) => String(n).padStart(2, '0');
  return [...(doisDigitos(data.getDate()) + doisDigitos(data.getMonth() + 1))];
}
