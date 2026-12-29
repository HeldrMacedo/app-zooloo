/**
 * Paleta do app em claro e escuro. Nas telas, use `useTema` ou `criarEstilos` (hooks/use-tema.ts), nunca um tema fixo.
 * Papéis e valores: `../zooloo/docs/design-docs/2026-12-28-identidade-visual.md`.
 */

/** Iguais nos dois temas. */
const comuns = {
  bordaCampo: '#3C849C',
  /** Casa de número sobre bloco de marca. */
  casa: '#2A506F',
  /** Laranja da marca: uma coisa por bloco. */
  destaque: '#E59934',
  destaqueTexto: '#0E2231',
  alerta: '#0E2231',
  alertaFundo: '#E59934',

  /** Fundo escurecido atrás de modais e menus. */
  veu: 'rgba(0,0,0,0.5)',
  branco: '#FFFFFF',
  preto: '#000000',
  /** Verde da marca WhatsApp */
  whatsapp: '#25D366',

  /** Cupom na tela, imitando papel térmico. */
  cupom: {
    papel: '#FFFDF0',
    borda: '#E8E2C8',
    texto: '#111111',
    aviso: '#333333',
    divisor: '#444444',
    pontilhado: '#888888',
  },

  /** Recibo na tela (resultados e prêmio pago): vira a imagem compartilhada. */
  recibo: { papel: '#FFFFFF', borda: '#E5E7EB', divisor: '#D1D5DB', texto: '#111827' },

  /** Círculo atrás do bicho nos resultados. */
  circuloBicho: '#C7D8E2',

  /** Revelação em cartas do instantâneo (selva noturna, madeira, dourado e o azul da marca). */
  revelacao: {
    fundo: '#0B1E3F',
    fundoEscuro: '#050D1F',
    dourado: '#F5B301',
    douradoClaro: '#FFE08A',
    madeira: '#7A4A22',
    pergaminho: '#F3E3C3',
    /** Texto, casa e selo da carta: o azul da marca. */
    textoCarta: '#16324A',
    textoApagado: '#5A6874',
    /** Fundo de botão e texto de apoio sobre a floresta. */
    claro: '#C7D8E2',
    claroTexto: '#0E2231',
  },
};

type CorDoTema =
  | 'fundo'
  | 'superficie'
  | 'superficieApoio'
  | 'borda'
  | 'texto'
  | 'textoApoio'
  | 'botao'
  | 'botaoTexto'
  | 'botaoDesativado'
  | 'botaoDesativadoTexto'
  | 'marca'
  | 'marcaTopo'
  | 'link'
  | 'abaAtiva'
  | 'abaAtivaTexto'
  | 'sucesso'
  | 'sucessoFundo'
  | 'erro'
  | 'erroFundo'
  | 'erroTexto';

export type Cores = Record<CorDoTema, string> & typeof comuns;

export const coresClaras: Cores = {
  ...comuns,
  fundo: '#F5F1EB',
  superficie: '#FAF7F2',
  superficieApoio: '#EFEAE1',
  borda: '#E6DFD3',
  texto: '#16324A',
  textoApoio: '#5A6874',
  botao: '#16324A',
  botaoTexto: '#FFFFFF',
  botaoDesativado: '#E6DFD3',
  botaoDesativadoTexto: '#5A6874',
  marca: '#16324A',
  marcaTopo: '#16324A',
  link: '#2D6E85',
  abaAtiva: '#C7D8E2',
  abaAtivaTexto: '#16324A',
  sucesso: '#18744C',
  sucessoFundo: '#DFE7DE',
  erro: '#AD4621',
  erroFundo: '#F2E5DD',
  erroTexto: '#FFFFFF',
};

export const coresEscuras: Cores = {
  ...comuns,
  fundo: '#0B1D2C',
  superficie: '#132B3E',
  superficieApoio: '#18344B',
  borda: '#1E3D56',
  texto: '#F1F5F9',
  textoApoio: '#94A3B8',
  botao: '#C7D8E2',
  botaoTexto: '#0E2231',
  botaoDesativado: '#1E3D56',
  botaoDesativadoTexto: '#94A3B8',
  marca: '#18344B',
  marcaTopo: '#132B3E',
  link: '#C7D8E2',
  abaAtiva: '#18344B',
  abaAtivaTexto: '#C7D8E2',
  sucesso: '#80ED99',
  sucessoFundo: '#22464B',
  erro: '#EA8461',
  erroFundo: '#283442',
  erroTexto: '#0E2231',
};
