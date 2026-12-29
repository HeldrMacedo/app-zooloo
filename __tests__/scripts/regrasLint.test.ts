/**
 * @jest-environment node
 *
 * Regras de código do eslint.config.js (golden-principles 2, 4 e 5), com amostras válidas e inválidas.
 */
import { Linter } from 'eslint';
import path from 'path';

const config = require('@/eslint.config.js');

const REGRAS = ['no-restricted-syntax', 'no-restricted-globals', 'no-restricted-properties', 'no-restricted-imports'];
const linter = new Linter({ configType: 'flat', cwd: path.resolve(__dirname, '../..') });

function violacoes(arquivo: string, codigo: string): string[] {
  const mensagens = linter.verify(codigo, config, { filename: path.resolve(__dirname, '../..', arquivo) });
  expect(mensagens.filter((m) => m.fatal)).toEqual([]);
  return mensagens.filter((m) => REGRAS.includes(m.ruleId ?? '')).map((m) => m.ruleId as string);
}

describe('literais de cor', () => {
  it.each([
    ['curta', `export const s = { color: '#fff' };`],
    ['curta com alfa', `export const s = { color: '#FFF8' };`],
    ['longa', `export const s = { color: '#0a7ea4' };`],
    ['longa com alfa', `export const s = { color: '#0A7EA480' };`],
    ['rgba', `export const s = { color: 'rgba(0,0,0,0.4)' };`],
    ['hsl', `export const s = { color: 'hsl(210, 50%, 50%)' };`],
    ['template', 'export const s = { color: `#ffffff` };'],
    ['rgba em template', 'export const s = (a: number) => ({ color: `rgba(0,0,0,${a})` });'],
    ['atributo JSX', `export const X = () => <Icone color="#25D366" />;`],
  ])('recusa cor %s em app e components', (_nome, codigo) => {
    expect(violacoes('app/tela.tsx', codigo)).toEqual(['no-restricted-syntax']);
    expect(violacoes('components/aposta/Peca.tsx', codigo)).toEqual(['no-restricted-syntax']);
  });

  it.each([
    ['token pelo alias', `import { coresClaras } from '@/assets/styles/cores';\nexport const s = { color: coresClaras.branco };`],
    ['transparent', `export const s = { backgroundColor: 'transparent' };`],
    ['texto com cerquilha', `export const t = ['#1', 'Bilhete #123456', '#ganhou'];`],
  ])('aceita %s', (_nome, codigo) => {
    expect(violacoes('app/tela.tsx', codigo)).toEqual([]);
  });

  it('a mensagem aponta para a paleta atual', () => {
    const [m] = linter.verify(`export const s = { color: '#fff' };`, config, { filename: path.resolve(__dirname, '../../app/tela.tsx') });
    expect(m.message).toContain('assets/styles/cores');
  });

  it('aceita literal no arquivo de tokens', () => {
    expect(violacoes('assets/styles/cores.ts', `export const cores = { branco: '#FFFFFF' };`)).toEqual([]);
  });
});

describe('peso de fonte', () => {
  const peso = `export const s = { titulo: { fontWeight: '700' } };`;

  it('recusa em app e components, com a chave entre aspas ou não', () => {
    expect(violacoes('app/tela.tsx', peso)).toEqual(['no-restricted-syntax']);
    expect(violacoes('components/ui/peca.tsx', `export const s = { 'fontWeight': 'bold' };`)).toEqual(['no-restricted-syntax']);
  });

  it.each(['components/PuleTermica.tsx', 'components/relatorio/CupomResultados.tsx'])(
    'aceita no cupom %s, que continua sem cor literal',
    (arquivo) => {
      expect(violacoes(arquivo, peso)).toEqual([]);
      expect(violacoes(arquivo, `export const s = { color: '#fff' };`)).toEqual(['no-restricted-syntax']);
    },
  );
});

describe('fetch', () => {
  const direto = `export const f = () => fetch('/x');`;

  it.each(['app/tela.tsx', 'components/Peca.tsx', 'services/outroService.ts', 'hooks/useX.ts'])('recusa em %s', (arquivo) => {
    expect(violacoes(arquivo, direto)).toEqual(['no-restricted-globals']);
    expect(violacoes(arquivo, `export const f = () => globalThis.fetch('/x');`)).toEqual(['no-restricted-properties']);
    expect(violacoes(arquivo, `export const f = () => window.fetch('/x');`)).toEqual(['no-restricted-properties']);
  });

  it('recusa o fetch do Expo, com ou sem apelido', () => {
    expect(violacoes('services/outroService.ts', `import { fetch as f } from 'expo/fetch';\nexport default f;`)).toEqual(['no-restricted-imports']);
    expect(violacoes('app/tela.tsx', `export const f = () => import('expo/fetch');`)).toEqual(['no-restricted-syntax']);
    expect(violacoes('app/tela.tsx', `export const f = require('expo/fetch');`)).toEqual(['no-restricted-syntax']);
  });

  it('aceita no cliente autorizado', () => {
    expect(violacoes('services/apiClient.ts', direto)).toEqual([]);
  });

  it('aceita teste que simula a rede', () => {
    expect(violacoes('__tests__/services/x.test.ts', `global.fetch = jest.fn();\nexpect(fetch).toHaveBeenCalled();`)).toEqual([]);
  });
});

describe('imports ascendentes', () => {
  it.each([
    ['import', `import x from '../../services/auth';\nexport default x;`, 'no-restricted-imports'],
    ['import disfarçado', `import x from './../../services/auth';\nexport default x;`, 'no-restricted-imports'],
    ['reexport', `export * from '../../../types/aposta';`, 'no-restricted-imports'],
    ['require', `export const x = require('../../services/auth');`, 'no-restricted-syntax'],
    ['import dinâmico', `export const x = () => import('../../services/auth');`, 'no-restricted-syntax'],
  ])('recusa %s com dois níveis', (_nome, codigo, regra) => {
    expect(violacoes('app/aposta/tela.tsx', codigo)).toEqual([regra]);
    expect(violacoes('services/apiClient.ts', codigo)).toEqual([regra]);
  });

  it('recusa jest.mock com dois níveis', () => {
    expect(violacoes('__tests__/app/x.test.tsx', `jest.mock('../../services/auth');`)).toEqual(['no-restricted-syntax']);
  });

  it.each([
    ['alias', `import x from '@/services/auth';\nexport default x;`],
    ['mesmo nível', `import x from './auth';\nexport default x;`],
    ['um nível', `import x from '../auth';\nexport default x;`],
  ])('aceita %s', (_nome, codigo) => {
    expect(violacoes('app/aposta/tela.tsx', codigo)).toEqual([]);
  });
});
