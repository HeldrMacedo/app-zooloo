import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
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
  /**
   * Devolve ao carrinho os itens de uma venda que não foi registrada, antes dos que já estão lá.
   * `false` quando não cabem (outro jogo ou limite de 150): o carrinho fica como está.
   */
  restaurarItens: (itens: ApostaItem[]) => boolean;
  getTotalEstimado: () => number;
  itensQuantidade: number;
  /** Chamar antes de um `await`; a função devolvida diz se a sessão de então ainda é a atual. */
  capturarSessao: () => () => boolean;
}

const CarrinhoContext = createContext<CarrinhoContextData | undefined>(undefined);

const novoId = () => Math.random().toString(36).substr(2, 9) + Date.now().toString(36);

interface ProviderProps {
  children: ReactNode;
  /** Identidade do operador logado. Mudou (inclusive saiu): carrinho novo. */
  sessao?: string | null;
}

export const CarrinhoProvider = ({ children, sessao = null }: ProviderProps) => {
  const [estado, setEstado] = useState({ sessao, geracao: 0, itens: [] as ApostaItem[] });
  if (estado.sessao !== sessao) {
    setEstado({ sessao, geracao: estado.geracao + 1, itens: [] });
  }
  const { itens, geracao } = estado;

  const geracaoAtual = useRef(geracao);
  useEffect(() => {
    geracaoAtual.current = geracao;
  }, [geracao]);
  const capturarSessao = () => () => geracaoAtual.current === geracao;

  // Função capturada antes de um `await` confere o carrinho de agora, não o daquele desenho.
  const itensAtuais = useRef(itens);
  useEffect(() => {
    itensAtuais.current = itens;
  }, [itens]);

  // Callback criado numa sessão encerrada (resposta atrasada) não altera o carrinho da atual.
  const setItens = (mudar: (prev: ApostaItem[]) => ApostaItem[]) =>
    setEstado((e) => (e.geracao === geracao ? { ...e, itens: mudar(e.itens) } : e));
  const jogo = itens.length > 0 ? jogoDoItem(itens[0]) : null;

  const adicionarItens = (novos: Omit<ApostaItem, 'id_interno'>[]) => {
    if (novos.length === 0) return;
    const atuais = itensAtuais.current;
    const cabem = LIMITE_ITENS_CARRINHO - atuais.length;
    if (novos.length > cabem) {
      throw new Error(
        cabem <= 0
          ? `Limite máximo de ${LIMITE_ITENS_CARRINHO} apostas atingido.`
          : `${cabem === 1 ? 'Cabe só mais 1 aposta' : `Cabem só mais ${cabem} apostas`} no carrinho ` +
              `(limite de ${LIMITE_ITENS_CARRINHO}).`,
      );
    }
    const jogoAtual = jogoDoItem(atuais[0] ?? novos[0]);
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
    setItens(() => []);
  };

  const restaurarItens = (restaurados: ApostaItem[]) => {
    const atuais = itensAtuais.current;
    const faltando = restaurados.filter((r) => !atuais.some((i) => i.id_interno === r.id_interno));
    if (faltando.length === 0) return true;
    if (
      atuais.length > 0 &&
      (atuais.length + faltando.length > LIMITE_ITENS_CARRINHO ||
        faltando.some((r) => jogoDoItem(r) !== jogoDoItem(atuais[0])))
    ) {
      return false;
    }
    setItens((prev) => [...faltando, ...prev]);
    return true;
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
        capturarSessao,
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
