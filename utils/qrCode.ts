import qrcode from 'qrcode-generator';

/**
 * QR Code do pule. Carrega só o código de autorização (`string_autorizacao`) que o backend
 * devolve: quem lê pede o bilhete ao backend (`BilheteRestService::porAutorizacao`), então o QR
 * não traz nada que permita forjar o bilhete.
 *
 * A matriz sai daqui e serve à tela, à imagem compartilhada e à impressora (o módulo nativo
 * transforma as linhas em bitmap), para os três mostrarem o mesmo QR.
 */

/** Mesmo formato que o backend aceita em `porAutorizacao`. */
const CODIGO_VALIDO = /^[A-Z0-9]{6,60}$/;

export const MSG_CODIGO_INVALIDO = 'Código do bilhete inválido. Confira o código "Aut" do comprovante.';

/** Margem branca em módulos em volta do QR (a norma pede 4). */
export const MARGEM_QR = 4;

/** Normaliza o que veio da câmera ou do teclado: maiúsculas, sem espaços nas pontas. */
export function normalizarCodigoBilhete(texto: string): string {
  return texto.trim().toUpperCase();
}

export function codigoBilheteValido(texto: string): boolean {
  return CODIGO_VALIDO.test(normalizarCodigoBilhete(texto));
}

/** Conteúdo do QR do pule, ou `null` quando o bilhete não tem autorização válida. */
export function conteudoQrPule(autorizacao: string | null | undefined): string | null {
  if (!autorizacao) return null;
  const codigo = normalizarCodigoBilhete(autorizacao);
  return CODIGO_VALIDO.test(codigo) ? codigo : null;
}

/**
 * Matriz do QR com a margem: uma string por linha, `1` = módulo escuro. Correção de erro M
 * (aguenta papel térmico gasto ou amassado) e modo alfanumérico (menor QR para o código).
 */
export function matrizQr(conteudo: string): string[] {
  const qr = qrcode(0, 'M');
  qr.addData(conteudo, 'Alphanumeric');
  qr.make();
  const n = qr.getModuleCount();
  const total = n + MARGEM_QR * 2;
  const vazia = '0'.repeat(total);
  const linhas: string[] = [];
  for (let i = 0; i < MARGEM_QR; i++) linhas.push(vazia);
  for (let r = 0; r < n; r++) {
    let linha = '0'.repeat(MARGEM_QR);
    for (let c = 0; c < n; c++) linha += qr.isDark(r, c) ? '1' : '0';
    linhas.push(linha + '0'.repeat(MARGEM_QR));
  }
  for (let i = 0; i < MARGEM_QR; i++) linhas.push(vazia);
  return linhas;
}

/**
 * Trechos escuros de uma linha como `[início, comprimento]`: a tela desenha um retângulo por
 * trecho em vez de um por módulo.
 */
export function trechosEscuros(linha: string): [number, number][] {
  const trechos: [number, number][] = [];
  let inicio = -1;
  for (let i = 0; i <= linha.length; i++) {
    const escuro = linha[i] === '1';
    if (escuro && inicio < 0) inicio = i;
    if (!escuro && inicio >= 0) {
      trechos.push([inicio, i - inicio]);
      inicio = -1;
    }
  }
  return trechos;
}
