import type { ApostaItem, ErroValidacaoJogo } from '@/types/aposta';

/**
 * Erros da pré-validação agrupados pelo item do carrinho (`id_interno`). O payload tem um jogo
 * por extração × item, na ordem de `montarJogosPayload`: `indice % itens.length` é o item.
 * Com mais de uma extração, a mensagem diz de qual extração é.
 */
export const errosPorItem = (
  erros: ErroValidacaoJogo[],
  itens: ApostaItem[],
  extracoes: { sorteio_id: number; descricao: string }[],
): Record<string, string[]> => {
  const porItem: Record<string, string[]> = {};
  if (itens.length === 0) return porItem;
  for (const erro of erros) {
    const item = itens[erro.indice % itens.length];
    if (!item) continue;
    const extracao = extracoes[Math.floor(erro.indice / itens.length)];
    const mensagem =
      extracoes.length > 1 && extracao ? `${extracao.descricao}: ${erro.mensagem}` : erro.mensagem;
    const lista = (porItem[item.id_interno] ??= []);
    if (!lista.includes(mensagem)) lista.push(mensagem);
  }
  return porItem;
};
