/**
 * @jest-environment node
 *
 * app.json: nome e tema da identidade visual, sem mudar o que identifica o app instalado.
 */
import fs from 'fs';
import path from 'path';

import { fontFamily } from '@/assets/styles/fontFamily';

const RAIZ = path.resolve(__dirname, '../..');
const { expo } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'app.json'), 'utf8'));

function opcoesDoPlugin(nome: string) {
  const plugin = expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === nome);
  return plugin?.[1];
}

describe('app.json', () => {
  it('troca só o nome exibido: pacote, slug e scheme continuam os do app instalado', () => {
    expect(expo.name).toBe('Zooloo');
    expect(expo.slug).toBe('app-zooloo');
    expect(expo.scheme).toBe('appzooloo');
    expect(expo.android.package).toBe('com.anonymous.appzooloo');
  });

  it('segue o tema do aparelho', () => {
    expect(expo.userInterfaceStyle).toBe('automatic');
  });

  it('splash usa o fundo e o símbolo de cada tema', () => {
    const splash = opcoesDoPlugin('expo-splash-screen');
    expect(splash.backgroundColor).toBe('#FAF7F2');
    expect(splash.dark.backgroundColor).toBe('#0B1D2C');
    expect(splash.imageWidth).toBe(150);
    expect(splash.dark.image).not.toBe(splash.image);
    for (const imagem of [splash.image, splash.dark.image]) {
      expect(fs.existsSync(path.join(RAIZ, imagem))).toBe(true);
    }
  });

  it('embute as quatro fontes que o fontFamily usa', () => {
    const fontes: string[] = opcoesDoPlugin('expo-font').fonts;
    // No Android a família é o nome do arquivo: nome diferente cai na fonte do sistema, sem erro.
    expect(fontes.map((f) => path.basename(f, '.ttf')).sort()).toEqual([...new Set(Object.values(fontFamily))].sort());
    expect(fontes).toHaveLength(4);
    for (const fonte of fontes) {
      expect(fs.existsSync(path.join(RAIZ, fonte))).toBe(true);
    }
  });
});
