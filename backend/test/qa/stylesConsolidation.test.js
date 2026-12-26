import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// UI-12 (REQ-SW-593) + US-UX-1 (REQ-SW-620): boje samo u tokenima, CSS do 200 linija, stari tokeni zabranjeni van token fajlova.
const STYLES = new URL('../../../frontend/src/styles/', import.meta.url).pathname;
const FRONTEND_SRC = new URL('../../../frontend/src/', import.meta.url).pathname;
const TOKEN_FILES = new Set(['ui-tokens.css', 'ui-variant-stab.css', 'ui-theme-pink.css', 'ks-tokens.css']);
const COLOR_LITERAL = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\(\s*\d/;
const OLD_TOKEN = /\b--(text-primary|text-secondary|bg-primary|bg-secondary|bg-tertiary|accent-hover|accent|danger|success|border|shadow|font-main)\b/;
const cssFiles = readdirSync(STYLES).filter((name) => name.endsWith('.css'));
const read = (name) => readFileSync(STYLES + name, 'utf8');

function walkSourceFiles(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkSourceFiles(path, acc);
    } else if (/\.(css|jsx|js)$/.test(entry.name)) {
      acc.push(path);
    }
  }
  return acc;
}

test('nijedna boja nije tvrdo upisana van fajlova tokena', () => {
  const offenders = cssFiles
    .filter((name) => !TOKEN_FILES.has(name))
    .flatMap((name) => read(name).replace(/\/\*[\s\S]*?\*\//g, '').split('\n')
      .map((line, index) => (COLOR_LITERAL.test(line) ? `${name}:${index + 1}` : null))
      .filter(Boolean));
  assert.deepEqual(offenders, []);
});

test('nijedan CSS fajl nije veci od 200 linija', () => {
  const large = cssFiles.filter((name) => read(name).trimEnd().split('\n').length > 200);
  assert.deepEqual(large, []);
});

test('global.css i komanda.css uvoze svaki CSS fajl tacno jednom i samo postojece', () => {
  const importsOf = (file) => [...read(file).matchAll(/@import '\.\/([^']+)';/g)].map((match) => match[1]);
  const imports = importsOf('global.css').flatMap((name) => [name, ...(existsSync(STYLES + name) ? importsOf(name) : [])]);
  assert.equal(new Set(imports).size, imports.length);
  assert.deepEqual(imports.filter((name) => !existsSync(STYLES + name)), []);
  assert.deepEqual(cssFiles.filter((name) => name !== 'global.css' && !imports.includes(name)), []);
  assert.ok(imports.indexOf('ui-variant-stab.css') > imports.indexOf('ui-tokens.css'));
  assert.ok(imports.indexOf('ui-theme-pink.css') > imports.indexOf('ui-variant-stab.css'));
});

test('roza tema mijenja samo postojece tokene', () => {
  const defined = new Set([...read('ui-tokens.css').matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1]));
  const pink = read('ui-theme-pink.css');
  assert.match(pink, /:root\[data-theme='pink'\]/);
  const overridden = [...pink.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1]);
  assert.ok(overridden.length > 10);
  assert.deepEqual(overridden.filter((name) => !defined.has(name)), []);
  for (const name of ['--ui-green', '--ui-line', '--ui-bg']) assert.ok(overridden.includes(name), name);
});

// REQ-SW-620: stari tokeni (--text-*, --bg-*, --accent, --border, …) ne smiju van fajlova tokena.
test('stari CSS tokeni nisu dozvoljeni van fajlova tokena', () => {
  const offenders = [];
  for (const path of walkSourceFiles(FRONTEND_SRC)) {
    const rel = path.slice(FRONTEND_SRC.length);
    if (rel.startsWith('styles/') && TOKEN_FILES.has(rel.slice('styles/'.length))) continue;
    const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    text.split('\n').forEach((line, index) => {
      if (OLD_TOKEN.test(line)) offenders.push(`${rel}:${index + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
});

test('LoadingState i ErrorState postoje u UI kitu', () => {
  const ui = new URL('../../../frontend/src/components/ui/', import.meta.url).pathname;
  assert.ok(existsSync(ui + 'LoadingState.jsx'));
  assert.ok(existsSync(ui + 'ErrorState.jsx'));
  const index = readFileSync(ui + 'index.js', 'utf8');
  assert.match(index, /LoadingState/);
  assert.match(index, /ErrorState/);
  assert.match(read('ui-kit-states.css'), /\.ui-loading\b/);
  assert.match(read('ui-kit-states.css'), /\.ui-error\b/);
});

test('ekrani Države, Gradovi i Vojske ne prelijevaju vodoravno (REQ-SW-1234)', () => {
  assert.match(read('dossier.css'), /\.dossier-page \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(read('dossier.css'), /\.dossier-page > \* \{ min-width: 0; \}/);
  assert.match(read('army-command.css'), /\.army-list-page \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(read('army-command.css'), /\.army-list-page > \* \{ min-width: 0; \}/);
  assert.match(read('simulation-state-transfers.css'), /\.states-hero-actions \{[^}]*flex-wrap: wrap/);
  assert.match(read('state-overview.css'), /\.so-equation \{[^}]*flex-wrap: wrap/);
  assert.match(read('ui-kit-data.css'), /\.ui-table-wrap \{[^}]*overflow-x: auto/);
});
