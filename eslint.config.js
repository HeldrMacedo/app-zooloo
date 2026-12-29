// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Regras do projeto: docs/design-docs/golden-principles.md (itens 2, 4 e 5).
// Testes: __tests__/scripts/regrasLint.test.ts.

const MSG_IMPORT = 'Use o alias "@/" no lugar de "../../".';
// `\x2F` é a barra: o seletor do ESLint termina a regex na primeira "/", mesmo escapada.
const DOIS_NIVEIS = String.raw`(^|\x2F)\.\.\x2F(.*\x2F)?\.\.(\x2F|$)`;
// `no-restricted-imports` só vê import/export; aqui entram require, import(), jest.mock e typeof import().
const CAMINHO_ASCENDENTE = [
  'CallExpression[callee.name="require"]',
  'CallExpression[callee.object.name="jest"]',
  'ImportExpression',
  'TSImportType',
].map((pai) => ({ selector: `${pai} > Literal[value=/${DOIS_NIVEIS}/]`, message: MSG_IMPORT }));

const MSG_FETCH = 'Use apiCall de "@/services/apiClient".';
const EXPO_FETCH = { selector: ':matches(CallExpression[callee.name="require"], ImportExpression) > Literal[value="expo/fetch"]', message: MSG_FETCH };

const MSG_COR = 'Use um token de "@/assets/styles/cores" no lugar da cor literal.';
const COR = String.raw`^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|\b(rgb|hsl)a?\(`;
const COR_LITERAL = [
  { selector: `Literal[value=/${COR}/i]`, message: MSG_COR },
  { selector: `TemplateElement[value.raw=/${COR}/i]`, message: MSG_COR },
];

// No Android, `fontWeight` com família própria troca a fonte pela do sistema ou engrossa o traço por conta própria.
const PESO = {
  selector: 'Property:matches([key.name="fontWeight"], [key.value="fontWeight"])',
  message: 'Use a família de "@/assets/styles/fontFamily" (ou "tipografia") no lugar de fontWeight.',
};

module.exports = defineConfig([
  expoConfig,
  {
    // Pastas geradas e de ferramentas; o restante do repositório entra no lint.
    ignores: ['dist/*', '**/.*/**', 'android/**', 'ios/**', 'coverage/**', 'graphify-out/**', '**/build/**'],
  },
  {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'expo/fetch', message: MSG_FETCH }],
          patterns: [{ regex: DOIS_NIVEIS, message: MSG_IMPORT }],
        },
      ],
      'no-restricted-syntax': ['error', ...CAMINHO_ASCENDENTE, EXPO_FETCH],
    },
  },
  {
    files: ['app/**', 'components/**'],
    rules: { 'no-restricted-syntax': ['error', ...CAMINHO_ASCENDENTE, EXPO_FETCH, ...COR_LITERAL, PESO] },
  },
  {
    // Cupons: fonte monoespaçada do sistema, iguais ao papel.
    files: ['components/PuleTermica.tsx', 'components/relatorio/CupomResultados.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...CAMINHO_ASCENDENTE, EXPO_FETCH, ...COR_LITERAL] },
  },
  {
    ignores: ['services/apiClient.ts', '__tests__/**'],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: MSG_FETCH }],
      'no-restricted-properties': [
        'error',
        ...['globalThis', 'global', 'window', 'self'].map((object) => ({ object, property: 'fetch', message: MSG_FETCH })),
      ],
    },
  },
  {
    // Mocks do Jest: fábricas com require, componentes anônimos e troca de membro do módulo.
    files: ['__tests__/**'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'react/display-name': 'off',
      'import/namespace': 'off',
    },
  },
]);
