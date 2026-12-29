import type { TextStyle } from 'react-native';
import { fontFamily } from '@/assets/styles/fontFamily';

/** Estilos de texto prontos, sem cor. O peso vem da família, nunca de `fontWeight`. */
export const tipografia: Record<'destaque' | 'titulo' | 'secao' | 'valor' | 'texto' | 'rotulo' | 'apoio', TextStyle> = {
  /** Número sorteado. */
  destaque: { fontFamily: fontFamily.titulo, fontSize: 40, lineHeight: 44 },
  titulo: { fontFamily: fontFamily.titulo, fontSize: 28, lineHeight: 34 },
  secao: { fontFamily: fontFamily.titulo, fontSize: 20, lineHeight: 26 },
  /** Dinheiro: algarismos da mesma largura. */
  valor: { fontFamily: fontFamily.forte, fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  texto: { fontFamily: fontFamily.texto, fontSize: 16, lineHeight: 24 },
  /** Rótulo e botão. */
  rotulo: { fontFamily: fontFamily.forte, fontSize: 15, lineHeight: 20 },
  apoio: { fontFamily: fontFamily.texto, fontSize: 14, lineHeight: 20 },
};
