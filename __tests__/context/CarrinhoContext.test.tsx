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

    // Resposta atrasada usa a função capturada antes: a checagem tem que valer para o carrinho de agora.
    it('adicionarItens capturado antes confere o limite do carrinho atual', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItens(Array.from({ length: 149 }, () => cartela));
      });
      const antigo = result.current.adicionarItens;
      act(() => {
        result.current.adicionarItem(cartela);
      });
      expect(() => {
        act(() => antigo([cartela]));
      }).toThrow('Limite máximo de 150 apostas atingido.');
      expect(result.current.itens).toHaveLength(150);
    });

    it('restaurarItens capturado antes devolve o item removido depois', () => {
      const { result } = renderHook(() => useCarrinho(), { wrapper });
      act(() => {
        result.current.adicionarItens([cartela, cartela]);
      });
      const daVenda = result.current.itens;
      const antigo = result.current.restaurarItens;
      act(() => {
        result.current.removerItem(daVenda[1].id_interno);
      });
      act(() => {
        antigo(daVenda);
      });
      expect(result.current.itens).toHaveLength(2);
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

describe('CarrinhoContext — ciclo por sessão', () => {
  const item = {
    modalidade: { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4 },
    palpites: ['1234'],
    colocacao_inicial: 1,
    colocacao_final: 1,
    valor_palpite: 5,
    total_item: 5,
    bitT_rateado: false,
  };
  let sessao: string | null = 'a';
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <CarrinhoProvider sessao={sessao}>{children}</CarrinhoProvider>
  );
  const montar = () => {
    sessao = 'a';
    const tela = renderHook(() => useCarrinho(), { wrapper });
    act(() => tela.result.current.adicionarItem(item));
    const trocarPara = (nova: string | null) => {
      sessao = nova;
      tela.rerender({});
    };
    return { ...tela, trocarPara };
  };

  it('sair ou mudar de identidade zera o carrinho; o operador seguinte começa vazio', () => {
    const { result, trocarPara } = montar();

    trocarPara(null);
    expect(result.current.itens).toEqual([]);
    trocarPara('b');
    expect(result.current.itens).toEqual([]);
    trocarPara('a');
    expect(result.current.itens).toEqual([]);
  });

  it('renovar a mesma sessão preserva os itens', () => {
    const { result, trocarPara } = montar();

    trocarPara('a');

    expect(result.current.itens).toHaveLength(1);
  });

  // A39: a conferência vale já na chamada seguinte, sem esperar o próximo desenho.
  describe('limite no mesmo ciclo', () => {
    const lote = (n: number) => Array.from({ length: n }, () => item);
    /** Duas inclusões no mesmo `act`: a primeira entra, a segunda tem que falhar. */
    const incluirDuas = (carrinho: ReturnType<typeof useCarrinho>) => {
      act(() => {
        carrinho.adicionarItem(item);
        expect(() => carrinho.adicionarItem(item)).toThrow('Limite máximo de 150 apostas atingido.');
      });
    };

    it('de 149 itens, a segunda inclusão falha e ficam 150', () => {
      const { result } = montar();
      act(() => result.current.adicionarItens(lote(148)));

      incluirDuas(result.current);

      expect(result.current.itens).toHaveLength(150);
    });

    it('a remoção no mesmo ciclo libera uma vaga só', () => {
      const { result } = montar();
      act(() => result.current.adicionarItens(lote(149)));
      const carrinho = result.current;

      act(() => {
        carrinho.removerItem(carrinho.itens[0].id_interno);
        carrinho.adicionarItem(item);
        expect(() => carrinho.adicionarItem(item)).toThrow('Limite máximo de 150 apostas atingido.');
      });

      expect(result.current.itens).toHaveLength(150);
    });

    it('depois da troca de operador vale o carrinho do novo', () => {
      const { result, trocarPara } = montar();
      act(() => result.current.adicionarItens(lote(149)));
      trocarPara('b');
      act(() => result.current.adicionarItens(lote(149)));

      incluirDuas(result.current);

      expect(result.current.itens).toHaveLength(150);
    });

    it('restaurar conta no limite da inclusão seguinte', () => {
      const { result } = montar();
      act(() => result.current.adicionarItens(lote(148)));

      act(() => {
        expect(result.current.restaurarItens([{ ...item, id_interno: 'v1' }])).toBe(true);
        expect(result.current.restaurarItens([{ ...item, id_interno: 'v1' }])).toBe(true);
        expect(() => result.current.adicionarItem(item)).toThrow('Limite máximo de 150 apostas atingido.');
      });

      expect(result.current.itens).toHaveLength(150);
    });

    it('limpar libera outro jogo no mesmo ciclo', () => {
      const { result } = montar();

      act(() => {
        result.current.limparCarrinho();
        result.current.adicionarItem({ ...item, filtro_banca: 2 });
      });

      expect(result.current.itens.map((i) => i.filtro_banca)).toEqual([2]);
    });
  });

  it('callbacks da sessão encerrada não alteram o carrinho da atual', () => {
    const { result, trocarPara } = montar();
    const deA = result.current;
    const ativa = deA.capturarSessao();
    expect(ativa()).toBe(true);
    trocarPara('b');
    act(() => result.current.adicionarItem({ ...item, palpites: ['9999'] }));

    act(() => {
      deA.limparCarrinho();
      deA.removerItem(result.current.itens[0].id_interno);
      deA.adicionarItens([item]);
      deA.restaurarItens(deA.itens);
    });

    expect(result.current.itens.map((i) => i.palpites[0])).toEqual(['9999']);
    expect(ativa()).toBe(false);
  });
});

describe('CarrinhoContext — chave Ratear', () => {
  const item = {
    modalidade: { id: 2, nome: 'MILHAR', sigla: 'M', digitos: 4 },
    palpites: ['1234'], colocacao_inicial: 1, colocacao_final: 1, valor_palpite: 10, total_item: 10, bitT_rateado: true,
  };
  const montar = () =>
    renderHook(() => useCarrinho(), {
      wrapper: ({ children }: { children: React.ReactNode }) => <CarrinhoProvider>{children}</CarrinhoProvider>,
    }).result;

  it('repetição dividida liga a chave no carrinho vazio e ela segue com o carrinho', () => {
    const r = montar();
    act(() => r.current.adicionarItens([item], true));
    expect(r.current.ratearExtracoes).toBe(true);
    act(() => r.current.adicionarItem(item));
    expect(r.current.ratearExtracoes).toBe(true);
  });

  it('carrinho novo começa com a chave desligada', () => {
    const r = montar();
    act(() => r.current.adicionarItens([item], true));
    act(() => r.current.limparCarrinho());
    act(() => r.current.adicionarItem(item));
    expect(r.current.ratearExtracoes).toBe(false);
  });

  it('repetição dividida não entra em carrinho que já tem apostas', () => {
    const r = montar();
    act(() => r.current.adicionarItem(item));
    act(() => {
      expect(() => r.current.adicionarItens([item], true)).toThrow('O carrinho mudou. Repita de novo.');
    });
    expect([r.current.itens.length, r.current.ratearExtracoes]).toEqual([1, false]);
  });

  it('a chave ligada pelo vendedor não muda ao incluir uma repetição sem divisão', () => {
    const r = montar();
    act(() => r.current.adicionarItem(item));
    act(() => r.current.setRatearExtracoes(true));
    act(() => r.current.adicionarItens([item], false));
    expect([r.current.itens.length, r.current.ratearExtracoes]).toEqual([2, true]);
  });
});
