#!/usr/bin/env node
/**
 * Confere classe e método de cada `apiCall` contra o catálogo REST do backend.
 *
 * - O catálogo (docs/generated/rest-catalogo.json) guarda a allowlist `RestEndpoints::MAPA` e os
 *   métodos `public static` dos serviços, com o commit do backend de onde saíram. A CI usa só ele.
 * - Com o backend ao lado (../zooloo), as chamadas também são conferidas contra o HEAD dele.
 * - Classe ou método que não é texto literal é erro: não dá para conferir.
 *
 * Uso: npm run rest:check       confere
 *      npm run rest:exportar    regrava o catálogo a partir do HEAD de ../zooloo
 * Opções: --raiz <app> --backend <zooloo>
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';

const { values: opcoes } = parseArgs({
  options: { raiz: { type: 'string' }, backend: { type: 'string' }, exportar: { type: 'boolean' } },
});
const RAIZ = resolve(opcoes.raiz ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const BACKEND = resolve(opcoes.backend ?? join(RAIZ, '../zooloo'));
const CATALOGO = join(RAIZ, 'docs/generated/rest-catalogo.json');
const CLIENTE = join('services', 'apiClient.ts'); // define apiCall e o repete depois do refresh
const PASTAS_FORA = new Set(['node_modules', '__tests__', 'android', 'ios', 'coverage', 'dist', 'docs', 'graphify-out', 'scripts']);

// ---------- backend ----------

const git = (...args) => execFileSync('git', ['-C', BACKEND, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

/** Tira comentários sem mexer nos textos entre aspas. */
const semComentarios = (codigo) =>
  codigo.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|\/\/.*|#(?!\[).*/g, (t) => (/^['"]/.test(t) ? t : ''));

const semPublico = (classes) =>
  Object.entries(classes).flatMap(([classe, { permitidos, publicos }]) =>
    permitidos.filter((m) => !publicos.includes(m)).map((m) => `${classe}::${m}`),
  );

/** Lê o commit, não a pasta: alteração local do backend não entra no catálogo. */
function lerBackend() {
  const revisao = git('rev-parse', 'HEAD').trim();
  const php = (arquivo) => semComentarios(git('show', `${revisao}:${arquivo}`));

  const mapa = php('app/service/rest/RestEndpoints.php').match(/const\s+MAPA\s*=\s*\[([\s\S]*?)\]\s*;/)?.[1];
  const permitidos = new Map(
    [...(mapa ?? '').matchAll(/'(\w+)'\s*=>\s*\[([^\]]*)\]/g)].map(([, classe, metodos]) => [
      classe,
      [...metodos.matchAll(/'(\w+)'/g)].map(([, m]) => m).sort(),
    ]),
  );
  if (!permitidos.size) throw new Error('RestEndpoints::MAPA não encontrado no backend.');

  const arquivos = git('ls-tree', '-r', '--name-only', revisao, 'app/service').split('\n');
  const classes = Object.fromEntries([...permitidos].map(([classe, metodos]) => [classe, { permitidos: metodos, publicos: [] }]));
  for (const arquivo of arquivos.sort()) {
    const classe = basename(arquivo, '.php');
    if (!classe.endsWith('RestService') && !permitidos.has(classe)) continue;
    const codigo = php(arquivo);
    if (!new RegExp(`\\bclass\\s+${classe}\\b`).test(codigo)) continue;
    const publicos = [...codigo.matchAll(/((?:\b(?:public|protected|private|static|final|abstract)\s+)+)function\s+&?(\w+)/g)]
      .filter(([, mod]) => /static/.test(mod) && !/private|protected/.test(mod))
      .map(([, , metodo]) => metodo)
      .sort();
    classes[classe] = { permitidos: permitidos.get(classe) ?? [], publicos };
  }

  const semMetodo = semPublico(classes);
  if (semMetodo.length) throw new Error(`Na allowlist, mas sem método public static: ${semMetodo.join(', ')}`);
  return { revisao, classes };
}

// ---------- app ----------

function* fontes(pasta) {
  for (const item of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, item.name);
    if (item.isDirectory()) {
      if (!PASTAS_FORA.has(item.name) && !item.name.startsWith('.')) yield* fontes(caminho);
    } else if (/\.[jt]sx?$/.test(item.name) && relative(RAIZ, caminho) !== CLIENTE) {
      yield caminho;
    }
  }
}

const nomeDaChave = (p) => (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name)) ? p.name.text : null);

/** `...x` depois do endpoint pode trocá-lo, salvo se for só objeto literal sem `class`/`method`. */
function podeTrocarEndpoint(e) {
  if (ts.isParenthesizedExpression(e)) return podeTrocarEndpoint(e.expression);
  if (ts.isConditionalExpression(e)) return podeTrocarEndpoint(e.whenTrue) || podeTrocarEndpoint(e.whenFalse);
  if (!ts.isObjectLiteralExpression(e)) return true;
  return e.properties.some((p) =>
    ts.isSpreadAssignment(p) ? podeTrocarEndpoint(p.expression) : [null, 'class', 'method'].includes(nomeDaChave(p)),
  );
}

/** `{ classe, metodo }` do corpo, ou null quando não dá para saber sem executar. */
function endpointDoCorpo(corpo) {
  if (!corpo || !ts.isObjectLiteralExpression(corpo)) return null;
  const achado = {};
  for (const p of corpo.properties) {
    if (ts.isSpreadAssignment(p)) {
      if (podeTrocarEndpoint(p.expression)) {
        delete achado.class;
        delete achado.method;
      }
      continue;
    }
    const chave = nomeDaChave(p);
    if (chave === null) return null;
    if (chave !== 'class' && chave !== 'method') continue;
    if (!ts.isPropertyAssignment(p) || !ts.isStringLiteralLike(p.initializer)) return null;
    achado[chave] = p.initializer.text;
  }
  return achado.class && achado.method ? { classe: achado.class, metodo: achado.method } : null;
}

function chamadasDoArquivo(arquivo) {
  const fonte = ts.createSourceFile(arquivo, readFileSync(arquivo, 'utf8'), ts.ScriptTarget.Latest, true);
  const nomes = new Set(['apiCall']);
  const chamadas = [];

  const visitar = (no) => {
    if (ts.isImportSpecifier(no)) {
      if (no.propertyName?.text === 'apiCall') nomes.add(no.name.text);
      return;
    }
    if (ts.isTypeQueryNode(no)) return;
    // `import * as cliente` e `cliente['apiCall']` esconderiam a chamada: tratados como referência dinâmica.
    const clienteInteiro = ts.isNamespaceImport(no) && /(^|\/)apiClient$/.test(no.parent.parent.moduleSpecifier.text);
    const porColchetes = ts.isStringLiteralLike(no) && no.text === 'apiCall' && ts.isElementAccessExpression(no.parent);
    if (clienteInteiro || porColchetes || (ts.isIdentifier(no) && nomes.has(no.text))) {
      // `cliente.apiCall(...)` conta como chamada direta.
      const alvo = ts.isPropertyAccessExpression(no.parent) && no.parent.name === no ? no.parent : no;
      const chamada = ts.isCallExpression(alvo.parent) && alvo.parent.expression === alvo ? alvo.parent : null;
      const { line, character } = fonte.getLineAndCharacterOfPosition(no.getStart());
      chamadas.push({
        local: `${relative(RAIZ, arquivo).replaceAll('\\', '/')}:${line + 1}:${character + 1}`,
        endpoint: chamada && endpointDoCorpo(chamada.arguments[0]),
      });
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return chamadas;
}

function problema({ endpoint }, { classes }) {
  if (!endpoint) return 'referência dinâmica: use apiCall({ class: \'...\', method: \'...\' }) com texto literal';
  const { classe, metodo } = endpoint;
  const servico = Object.hasOwn(classes, classe) ? classes[classe] : null;
  if (servico?.permitidos.includes(metodo)) return null;
  return servico?.publicos.includes(metodo)
    ? `${classe}::${metodo} existe no backend, mas está fora da allowlist (RestEndpoints::MAPA)`
    : `${classe}::${metodo} não existe no backend`;
}

// ---------- execução ----------

function exportar() {
  const catalogo = lerBackend();
  mkdirSync(dirname(CATALOGO), { recursive: true });
  writeFileSync(CATALOGO, `${JSON.stringify(catalogo, null, 2)}\n`);
  console.log(`Catálogo gravado (backend ${catalogo.revisao.slice(0, 7)}).`);
}

function conferir() {
  if (!existsSync(CATALOGO)) throw new Error('docs/generated/rest-catalogo.json ausente. Rode npm run rest:exportar com ../zooloo ao lado.');
  const catalogo = JSON.parse(readFileSync(CATALOGO, 'utf8'));
  if (!/^[0-9a-f]{40}$/.test(catalogo.revisao) || semPublico(catalogo.classes).length) {
    throw new Error('docs/generated/rest-catalogo.json inconsistente. Rode npm run rest:exportar com ../zooloo ao lado.');
  }
  const origens = [catalogo];

  if (existsSync(join(BACKEND, '.git'))) {
    const atual = lerBackend();
    if (JSON.stringify(atual.classes) !== JSON.stringify(catalogo.classes)) {
      console.warn(`aviso: catálogo (${catalogo.revisao.slice(0, 7)}) difere do backend (${atual.revisao.slice(0, 7)}). Rode npm run rest:exportar.`);
      origens.push(atual);
    }
  }

  const chamadas = [...fontes(RAIZ)].flatMap(chamadasDoArquivo);
  if (!chamadas.length) throw new Error('Nenhuma chamada apiCall encontrada.');
  let erros = 0;
  for (const chamada of chamadas) {
    for (const origem of origens) {
      const motivo = problema(chamada, origem);
      if (!motivo) continue;
      console.error(`erro: ${chamada.local} ${motivo} (backend ${origem.revisao.slice(0, 7)})`);
      erros++;
      break;
    }
  }
  console.log(`${chamadas.length} chamada(s) REST conferida(s), ${erros} erro(s).`);
  if (erros) process.exitCode = 1;
}

try {
  if (opcoes.exportar) exportar();
  else conferir();
} catch (e) {
  console.error(`erro: ${e.message}`);
  process.exitCode = 1;
}
