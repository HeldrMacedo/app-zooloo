import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import { CarrinhoProvider, useCarrinho } from '../../context/CarrinhoContext';

describe('CarrinhoContext', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <CarrinhoProvider>{children}</CarrinhoProvider>
  );

  const mockItem = {
    modalidade: { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4 },
    palpites: ['1234'],
    colocacao_inicial: 1,
    colocacao_final: 5,
    valor_palpite: 5.0,
    total_item: 25.0,
    bitT_rateado: false,
  };

  it('deve inicializar com carrinho vazio', () => {
    const { result } = renderHook(() => useCarrinho(), { wrapper });
    
    expect(result.current.itens).toEqual([]);
    expect(result.current.itensQuantidade).toBe(0);
    expect(result.current.getTotalEstimado()).toBe(0);
  });

  it('deve adicionar um item ao carrinho', () => {
    const { result } = renderHook(() => useCarrinho(), { wrapper });
    
    act(() => {
      result.current.adicionarItem(mockItem);
    });

    expect(result.current.itens.length).toBe(1);
    expect(result.current.itens[0].modalidade.nome).toBe('MILHAR');
    expect(result.current.itens[0].id_interno).toBeDefined();
    expect(result.current.itensQuantidade).toBe(1);
    expect(result.current.getTotalEstimado()).toBe(25.0);
  });

  it('deve remover um item do carrinho', () => {
    const { result } = renderHook(() => useCarrinho(), { wrapper });
    
    act(() => {
      result.current.adicionarItem(mockItem);
    });
    
    const id_interno = result.current.itens[0].id_interno;
    
    act(() => {
      result.current.removerItem(id_interno);
    });

    expect(result.current.itens.length).toBe(0);
  });

  it('deve limpar o carrinho', () => {
    const { result } = renderHook(() => useCarrinho(), { wrapper });
    
    act(() => {
      result.current.adicionarItem(mockItem);
      result.current.adicionarItem({ ...mockItem, total_item: 10.0 });
    });
    
    expect(result.current.itens.length).toBe(2);
    
    act(() => {
      result.current.limparCarrinho();
    });

    expect(result.current.itens.length).toBe(0);
    expect(result.current.getTotalEstimado()).toBe(0);
  });

  it('restaurarItens devolve os itens ao carrinho e junta com os novos do mesmo jogo', () => {
    const { result } = renderHook(() => useCarrinho(), { wrapper });
    const daVenda = [{ ...mockItem, id_interno: 'v1' }];
    let voltaram: boolean | undefined;

    act(() => {
      voltaram = result.current.restaurarItens(daVenda);
    });
    expect(voltaram).toBe(true);
    expect(result.current.itens).toEqual(daVenda);

    // Mesmos itens (venda recusada com o carrinho intacto): nada duplica.
    act(() => {
      voltaram = result.current.restaurarItens(daVenda);
    });
    expect(voltaram).toBe(true);
    expect(result.current.itens).toEqual(daVenda);

    // Pendência de antes de um reinício: as apostas antigas voltam antes das novas.
    act(() => {
      voltaram = result.current.restaurarItens([{ ...mockItem, id_interno: 'v0' }]);
    });
    expect(voltaram).toBe(true);
    expect(result.current.itens.map((i) => i.id_interno)).toEqual(['v0', 'v1']);
  });

  it('deve respeitar o limite de 150 itens', () => {
    const { result } = renderHook(() => useCarrinho(), { wrapper });
    
    act(() => {
      for (let i = 0; i < 150; i++) {
        result.current.adicionarItem(mockItem);
      }
    });

    expect(result.current.itens.length).toBe(150);

    // Tentando adicionar o 151º
    expect(() => {
      act(() => {
        result.current.adicionarItem(mockItem);
      });
    }).toThrow('Limite máximo de 150 apostas atingido.');
  });

  describe('um jogo por carrinho', () => {
    const cartela = {
      ...mockItem,
      filtro_banca: 2,
      modalidade: { id: 5, nome: 'Quininha 13', sigla: 'QUI', digitos: 2 },
      palpites: ['01', '02'],
      colocacao_final: 1,
      total_item: 2,
    };

    it('jogo é o filtro_banca dos itens; item sem filtro_banca é Jogo do Bicho', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      expect(result.current.jogo).toBeNull();

      act(() => {
        result.current.adicionarItem(mockItem);
      });
      expect(result.current.jogo).toBe(1);

      act(() => {
        result.current.limparCarrinho();
      });
      act(() => {
        result.current.adicionarItem(cartela);
      });
      expect(result.current.jogo).toBe(2);
    });

    it('recusa item de outro jogo', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItem(cartela);
      });
      expect(() => {
        act(() => {
          result.current.adicionarItem(mockItem);
        });
      }).toThrow('O carrinho já tem apostas de outro jogo.');
      expect(result.current.itens).toHaveLength(1);
    });

    it('adicionarItens põe o lote inteiro', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItens([cartela, cartela, cartela]);
      });
      expect(result.current.itens).toHaveLength(3);
      expect(new Set(result.current.itens.map((i) => i.id_interno)).size).toBe(3);
      expect(result.current.getTotalEstimado()).toBe(6);
    });

    it('adicionarItens que passa de 150 não adiciona nada', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItens(Array.from({ length: 149 }, () => cartela));
      });
      expect(() => {
        act(() => {
          result.current.adicionarItens([cartela, cartela]);
        });
      }).toThrow('Cabe só mais 1 aposta no carrinho (limite de 150).');
      expect(result.current.itens).toHaveLength(149);
    });

    it('lote maior que o espaço diz quantas apostas ainda cabem', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItens(Array.from({ length: 140 }, () => cartela));
      });
      expect(() => {
        act(() => {
          result.current.adicionarItens(Array.from({ length: 20 }, () => cartela));
        });
      }).toThrow('Cabem só mais 10 apostas no carrinho (limite de 150).');
      expect(result.current.itens).toHaveLength(140);
    });

    it('restaurarItens não mistura jogos nem passa de 150', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      let voltaram: boolean | undefined;
      act(() => {
        result.current.adicionarItem(cartela);
      });
      act(() => {
        voltaram = result.current.restaurarItens([{ ...mockItem, id_interno: 'jb' }]);
      });
      expect(voltaram).toBe(false);
      expect(result.current.itens).toHaveLength(1);

      act(() => {
        result.current.adicionarItens(Array.from({ length: 148 }, () => cartela));
      });
      act(() => {
        voltaram = result.current.restaurarItens([
          { ...cartela, id_interno: 'q1' },
          { ...cartela, id_interno: 'q2' },
        ]);
      });
      expect(voltaram).toBe(false);
      expect(result.current.itens).toHaveLength(149);
    });

    it('adicionarItens recusa lote de outro jogo', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItem(mockItem);
      });
      expect(() => {
        act(() => {
          result.current.adicionarItens([cartela]);
        });
      }).toThrow('O carrinho já tem apostas de outro jogo.');
    });

    it('adicionarItens vazio não faz nada', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItens([]);
      });
      expect(result.current.itens).toHaveLength(0);
    });
  });
});
