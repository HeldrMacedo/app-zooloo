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
  /**
   * Lote: adiciona todos ou nenhum (limite de 150 e mesmo jogo). `ratear` liga a chave e só vale no
   * carrinho vazio.
   */
  adicionarItens: (itens: Omit<ApostaItem, 'id_interno'>[], ratear?: boolean) => void;
  removerItem: (id_interno: string) => void;
  limparCarrinho: () => void;
  /**
   * Devolve ao carrinho os itens de uma venda que não foi registrada, antes dos que já estão lá.
   * `false` quando não cabem (outro jogo ou limite de 150): o carrinho fica como está.
   */
  restaurarItens: (itens: ApostaItem[]) => boolean;
  getTotalEstimado: () => number;
  /** Dividir o valor entre as extrações escolhidas. Carrinho que recebe a primeira aposta começa desligado. */
  ratearExtracoes: boolean;
  setRatearExtracoes: (ratear: boolean) => void;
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
  const [estado, setEstado] = useState({ sessao, geracao: 0, itens: [] as ApostaItem[], ratearExtracoes: false });
  if (estado.sessao !== sessao) {
    setEstado({ sessao, geracao: estado.geracao + 1, itens: [], ratearExtracoes: false });
  }
  const { itens, geracao, ratearExtracoes } = estado;

  // Carrinho de agora, gravado junto com o estado: a conferência não espera o próximo desenho.
  const atual = useRef({ geracao, itens });
  const abrirGeracao = () => {
    if (atual.current.geracao < geracao) atual.current = { geracao, itens: [] };
  };
  useEffect(abrirGeracao);
  const capturarSessao = () => () => atual.current.geracao === geracao;

  /** `null` em callback criado numa sessão encerrada (resposta atrasada): não altera o carrinho da atual. */
  const lerItens = (): ApostaItem[] | null => {
    abrirGeracao();
    return atual.current.geracao === geracao ? atual.current.itens : null;
  };
  const gravarItens = (novos: ApostaItem[]) => {
    atual.current = { geracao, itens: novos };
    setEstado((e) => (e.geracao === geracao ? { ...e, itens: novos } : e));
  };
  const setRatearExtracoes = (ratear: boolean) =>
    setEstado((e) => (e.geracao === geracao ? { ...e, ratearExtracoes: ratear } : e));
  const jogo = itens.length > 0 ? jogoDoItem(itens[0]) : null;

  const adicionarItens = (novos: Omit<ApostaItem, 'id_interno'>[], ratear = false) => {
    if (novos.length === 0) return;
    const atuais = lerItens();
    if (!atuais) return;
    if (ratear && atuais.length > 0) throw new Error('O carrinho mudou. Repita de novo.');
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
    gravarItens([...atuais, ...comId]);
    if (atuais.length === 0) setRatearExtracoes(ratear);
  };

  const adicionarItem = (item: Omit<ApostaItem, 'id_interno'>) => adicionarItens([item]);

  const removerItem = (id_interno: string) => {
    const atuais = lerItens();
    if (atuais) gravarItens(atuais.filter((item) => item.id_interno !== id_interno));
  };

  const limparCarrinho = () => {
    if (lerItens()) gravarItens([]);
  };

  const restaurarItens = (restaurados: ApostaItem[]) => {
    const atuais = lerItens();
    if (!atuais) return false;
    const faltando = restaurados.filter((r) => !atuais.some((i) => i.id_interno === r.id_interno));
    if (faltando.length === 0) return true;
    if (
      atuais.length > 0 &&
      (atuais.length + faltando.length > LIMITE_ITENS_CARRINHO ||
        faltando.some((r) => jogoDoItem(r) !== jogoDoItem(atuais[0])))
    ) {
      return false;
    }
    gravarItens([...faltando, ...atuais]);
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
        ratearExtracoes,
        setRatearExtracoes,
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
