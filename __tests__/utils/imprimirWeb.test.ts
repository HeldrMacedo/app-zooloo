/** @jest-environment jsdom */
import { imprimirElemento } from '@/utils/imprimirWeb';

describe('imprimirElemento', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="root"><button>Fechar</button><div id="cupom">Aut: TESTE</div></div>';
  });

  it('imprime só uma cópia do cupom, com fundos (QR), e limpa a página depois', () => {
    let folha = '';
    let estilo = '';
    window.print = jest.fn(() => {
      folha = document.body.lastElementChild?.textContent ?? '';
      estilo = document.head.lastElementChild?.textContent ?? '';
    });
    const antes = document.documentElement.outerHTML;

    imprimirElemento(document.getElementById('cupom')!);

    expect(window.print).toHaveBeenCalledTimes(1);
    expect(folha).toBe('Aut: TESTE');
    expect(estilo).toContain('print-color-adjust:exact');
    expect(estilo).toContain('body>:not(#impressao){display:none!important}');
    expect(document.documentElement.outerHTML).toBe(antes);
  });

  it('limpa a página mesmo se a impressão lançar', () => {
    window.print = jest.fn(() => {
      throw new Error('bloqueada');
    });
    const antes = document.documentElement.outerHTML;
    expect(() => imprimirElemento(document.getElementById('cupom')!)).toThrow('bloqueada');
    expect(document.documentElement.outerHTML).toBe(antes);
  });
});
