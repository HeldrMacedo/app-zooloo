/**
 * @jest-environment node
 *
 * scripts/check-rest.mjs pela linha de comando, com app e backend de mentira em pasta temporária.
 */
import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT = path.resolve(__dirname, '../../scripts/check-rest.mjs');

const ENDPOINTS = `<?php
class RestEndpoints
{
    public const MAPA = [
        // 'ComentadoRestService' => ['nada'],
        'VendaRestService' => ['registrar', // 'auxiliar'
            'lista'],
        'AppVersaoRestService'     => ['info'],
    ];
}
`;
const VENDA = `<?php
class VendaRestService
{
    /** public static function documentado() */
    public static function registrar($param) {}
    public static function lista($param) {}
    public static function auxiliar($param) {}
    private static function interno() {}
    public function deInstancia() {}
}
`;
const VERSAO = `<?php
class AppVersaoRestService
{
    static public function info($param) {}
}
`;

let raiz: string;
let app: string;
let backend: string;

function gravar(base: string, arquivo: string, conteudo: string) {
  const destino = path.join(base, arquivo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, conteudo);
}

function git(...args: string[]) {
  return execFileSync('git', ['-C', backend, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' });
}

function commit() {
  git('add', '-A');
  git('-c', 'commit.gpgsign=false', 'commit', '-qm', 'x', '--no-verify');
}

function rodar(...args: string[]) {
  const r = spawnSync('node', [SCRIPT, '--raiz', app, '--backend', backend, ...args], { encoding: 'utf8' });
  return { codigo: r.status, saida: r.stdout + r.stderr };
}

const servico = (chamada: string) =>
  gravar(app, 'services/venda.ts', `import { apiCall } from '@/services/apiClient';\n\nexport const f = (x: any) =>\n  ${chamada};\n`);

// Repositório e catálogo prontos uma vez só; cada teste mexe na própria cópia.
let modelo: string;

function usar(base: string) {
  raiz = base;
  app = path.join(raiz, 'app');
  backend = path.join(raiz, 'backend');
}

beforeAll(() => {
  modelo = fs.mkdtempSync(path.join(os.tmpdir(), 'check-rest-modelo-'));
  usar(modelo);
  gravar(backend, 'app/service/rest/RestEndpoints.php', ENDPOINTS);
  gravar(backend, 'app/service/rest/VendaRestService.php', VENDA);
  gravar(backend, 'app/service/rest/AppVersaoRestService.php', VERSAO);
  git('init', '-q');
  commit();
  servico(`apiCall<string>({ class: 'VendaRestService', method: 'registrar' })`);
  expect(rodar('--exportar').codigo).toBe(0);
});

beforeEach(() => {
  usar(fs.mkdtempSync(path.join(os.tmpdir(), 'check-rest-')));
  fs.cpSync(modelo, raiz, { recursive: true });
});

afterEach(() => fs.rmSync(raiz, { recursive: true, force: true }));
afterAll(() => fs.rmSync(modelo, { recursive: true, force: true }));

it('exporta a allowlist e os métodos públicos com o commit do backend', () => {
  const catalogo = JSON.parse(fs.readFileSync(path.join(app, 'docs/generated/rest-catalogo.json'), 'utf8'));
  expect(catalogo).toEqual({
    revisao: git('rev-parse', 'HEAD').trim(),
    classes: {
      AppVersaoRestService: { permitidos: ['info'], publicos: ['info'] },
      VendaRestService: { permitidos: ['lista', 'registrar'], publicos: ['auxiliar', 'lista', 'registrar'] },
    },
  });
});

it('não exporta quando a allowlist cita método que não é público', () => {
  gravar(backend, 'app/service/rest/VendaRestService.php', VENDA.replace('public static function lista', 'private static function lista'));
  commit();
  const r = rodar('--exportar');
  expect(r.codigo).toBe(1);
  expect(r.saida).toContain('VendaRestService::lista');
});

it('não exporta quando a classe mudou de nome dentro do arquivo', () => {
  gravar(backend, 'app/service/rest/VendaRestService.php', VENDA.replace('class VendaRestService', 'class OutroRestService'));
  commit();
  expect(rodar('--exportar').codigo).toBe(1);
});

it.each([
  ['método permitido', `apiCall({ class: 'VendaRestService', method: 'registrar', itens: x })`],
  ['método público da allowlist', `apiCall({ class: 'AppVersaoRestService', method: 'info' }, { skipAuth: true })`],
  ['spread que não troca o endpoint', `apiCall({ class: 'VendaRestService', method: 'lista', ...(x ? { data: x } : {}) })`],
  ['spread antes do endpoint', `apiCall({ ...x, class: 'VendaRestService', method: 'lista' })`],
])('aceita %s', (_nome, chamada) => {
  servico(chamada);
  expect(rodar()).toEqual({ codigo: 0, saida: expect.stringContaining('1 chamada(s)') });
});

it.each([
  ['método fora da allowlist', `apiCall({ class: 'VendaRestService', method: 'auxiliar' })`, 'fora da allowlist'],
  ['método renomeado', `apiCall({ class: 'VendaRestService', method: 'gravar' })`, 'não existe'],
  ['método privado', `apiCall({ class: 'VendaRestService', method: 'interno' })`, 'não existe'],
  ['classe desconhecida', `apiCall({ class: 'OutraRestService', method: 'lista' })`, 'não existe'],
  ['nome herdado de Object', `apiCall({ class: 'constructor', method: 'lista' })`, 'não existe'],
  ['método dinâmico', `apiCall({ class: 'VendaRestService', method: x })`, 'dinâmica'],
  ['corpo dinâmico', `apiCall(x)`, 'dinâmica'],
  ['spread que pode trocar o endpoint', `apiCall({ class: 'VendaRestService', method: 'lista', ...x })`, 'dinâmica'],
  ['apiCall por colchetes', `x['apiCall']({ class: 'VendaRestService', method: 'lista' })`, 'dinâmica'],
  ['apiCall passado adiante', `x(apiCall)`, 'dinâmica'],
])('recusa %s com arquivo e linha', (_nome, chamada, motivo) => {
  servico(chamada);
  const r = rodar();
  expect(r.codigo).toBe(1);
  expect(r.saida).toMatch(new RegExp(`services/venda\\.ts:4:\\d+ .*${motivo}`));
});

it('acompanha apiCall importado com outro nome', () => {
  gravar(app, 'app/tela.tsx', `import { apiCall as chamar } from '../services/apiClient';\nchamar({ class: 'VendaRestService', method: 'gravar' });\n`);
  expect(rodar().saida).toMatch(/app\/tela\.tsx:2:\d+ .*não existe/);
});

it('recusa importar o cliente inteiro, que esconderia a chamada', () => {
  gravar(app, 'app/tela.tsx', `import * as cliente from '@/services/apiClient';\ncliente['api' + 'Call']({});\n`);
  expect(rodar().saida).toMatch(/app\/tela\.tsx:1:\d+ .*dinâmica/);
});

it('ignora os testes do app', () => {
  gravar(app, '__tests__/x.test.ts', `apiCall({ class: 'Qualquer', method: 'x' });\n`);
  expect(rodar().codigo).toBe(0);
});

it('falha sem o catálogo', () => {
  fs.rmSync(path.join(app, 'docs'), { recursive: true });
  const r = rodar();
  expect(r.codigo).toBe(1);
  expect(r.saida).toContain('rest:exportar');
});

it.each([
  ['permitido que não é público', (c: any) => c.classes.VendaRestService.permitidos.push('gravar')],
  ['sem revisão', (c: any) => delete c.revisao],
])('recusa catálogo inconsistente: %s', (_nome, estragar) => {
  fs.rmSync(backend, { recursive: true });
  const arquivo = path.join(app, 'docs/generated/rest-catalogo.json');
  const catalogo = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  estragar(catalogo);
  fs.writeFileSync(arquivo, JSON.stringify(catalogo));
  const r = rodar();
  expect(r.codigo).toBe(1);
  expect(r.saida).toContain('rest:exportar');
});

it('funciona sem o repositório do backend (CI)', () => {
  fs.rmSync(backend, { recursive: true });
  expect(rodar().codigo).toBe(0);
  servico(`apiCall({ class: 'VendaRestService', method: 'gravar' })`);
  expect(rodar().codigo).toBe(1);
});

it('com o backend ao lado, recusa a chamada que ele já não tem', () => {
  gravar(backend, 'app/service/rest/RestEndpoints.php', ENDPOINTS.replace(`'registrar', `, ''));
  commit();
  const r = rodar();
  expect(r.codigo).toBe(1);
  expect(r.saida).toMatch(/services\/venda\.ts:4:\d+ .*fora da allowlist/);
});

it('avisa quando o catálogo está atrasado sem afetar o app', () => {
  gravar(backend, 'app/service/rest/RestEndpoints.php', ENDPOINTS.replace(`'lista'`, ''));
  commit();
  const r = rodar();
  expect(r.codigo).toBe(0);
  expect(r.saida).toContain('aviso');
});
