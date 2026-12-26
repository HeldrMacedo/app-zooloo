/**
 * O navegador imprime só a área visível da tela rolável e sem cores de fundo: cortaria o cupom e
 * sumiria com o QR, que é feito de fundos.
 */
const ESTILO = `@media screen{#impressao{display:none}}
@media print{
html,body{height:auto!important;overflow:visible!important}
body>:not(#impressao){display:none!important}
#impressao *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}`;

/** Web: imprime uma cópia do elemento, sem o resto da página. */
export function imprimirElemento(elemento: HTMLElement): void {
  const estilo = document.createElement('style');
  estilo.textContent = ESTILO;
  const folha = document.createElement('div');
  folha.id = 'impressao';
  folha.append(elemento.cloneNode(true));
  document.head.append(estilo);
  document.body.append(folha);
  try {
    window.print();
  } finally {
    folha.remove();
    estilo.remove();
  }
}
