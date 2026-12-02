import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ApostaItem } from '@/types/aposta';

export const LIMITE_ITENS_CARRINHO = 150;

/** Jogo do item; item sem `filtro_banca` (antigo) é Jogo do Bicho. */
export const jogoDoItem = (item: Pick<ApostaItem, 'filtro_banca'>): number => item.filtro_banca ?? 1;

interface CarrinhoContextData {
  itens: ApostaItem[];
  /** `filtro_banca` das apostas no carrinho (um jogo por carrinho), ou `null` se vazio. */
  jogo: number | null;
  adicionarItem: (item: Omit<ApostaItem, 'id_interno'>) => void;
  /** Lote: adiciona todos ou nenhum (limite de 150 e mesmo jogo). */
  adicionarItens: (itens: Omit<ApostaItem, 'id_interno'>[]) => void;
  removerItem: (id_interno: string) => void;
  limparCarrinho: () => void;
  /** Devolve ao carrinho vazio os itens de uma venda que não foi registrada. */
  restaurarItens: (itens: ApostaItem[]) => void;
  getTotalEstimado: () => number;
  itensQuantidade: number;
}

const CarrinhoContext = createContext<CarrinhoContextData | undefined>(undefined);

const novoId = () => Math.random().toString(36).substr(2, 9) + Date.now().toString(36);

export const CarrinhoProvider = ({ children }: { children: ReactNode }) => {
  const [itens, setItens] = useState<ApostaItem[]>([]);
  const jogo = itens.length > 0 ? jogoDoItem(itens[0]) : null;

  const adicionarItens = (novos: Omit<ApostaItem, 'id_interno'>[]) => {
    if (novos.length === 0) return;
    if (itens.length + novos.length > LIMITE_ITENS_CARRINHO) {
      throw new Error(`Limite máximo de ${LIMITE_ITENS_CARRINHO} apostas atingido.`);
    }
    const jogoAtual = jogo ?? jogoDoItem(novos[0]);
    if (novos.some((n) => jogoDoItem(n) !== jogoAtual)) {
      throw new Error('O carrinho já tem apostas de outro jogo.');
    }
    const comId: ApostaItem[] = novos.map((n) => ({ ...n, id_interno: novoId() }));
    setItens((prev) => [...prev, ...comId]);
  };

  const adicionarItem = (item: Omit<ApostaItem, 'id_interno'>) => adicionarItens([item]);

  const removerItem = (id_interno: string) => {
    setItens((prev) => prev.filter((item) => item.id_interno !== id_interno));
  };

  const limparCarrinho = () => {
    setItens([]);
  };

  const restaurarItens = (restaurados: ApostaItem[]) => {
    setItens((prev) => (prev.length === 0 ? restaurados : prev));
  };

  const getTotalEstimado = () => {
    return itens.reduce((total, item) => total + item.total_item, 0);
  };

  return (
    <CarrinhoContext.Provider
      value={{
        itens,
        jogo,
        adicionarItem,
        adicionarItens,
        removerItem,
        limparCarrinho,
        restaurarItens,
        getTotalEstimado,
        itensQuantidade: itens.length,
      }}
    >
      {children}
    </CarrinhoContext.Provider>
  );
};

export const useCarrinho = () => {
  const context = useContext(CarrinhoContext);
  if (context === undefined) {
    throw new Error('useCarrinho deve ser usado dentro de um CarrinhoProvider');
  }
  return context;
};
