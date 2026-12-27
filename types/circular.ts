/** Aviso da banca ainda não lido pelo usuário (`CircularRestService::pendentes`). */
export interface Circular {
  circular_id: number;
  titulo: string;
  /** Texto simples, com quebras de linha. */
  mensagem: string;
  inicio: string;
  /** Identifica o texto exibido; volta em `marcarLida`. */
  versao: string;
}
