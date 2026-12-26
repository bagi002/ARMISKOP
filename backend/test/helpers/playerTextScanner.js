import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Čita sav tekst iz izvora igre (stringovi, šabloni i JSX tekst) i nalazi riječi napisane bez kvačica
// (REQ-SW-1437). Rječnik se ne održava ručno: riječ koja u igri bar jednom postoji sa kvačicama smije da se
// pojavi bez njih samo ako je i to ispravna riječ (HOMOGRAPHS).
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const { parse } = createRequire(new URL('../../../frontend/package.json', import.meta.url))('@babel/parser');
const SOURCES = ['backend/src', 'shared', 'frontend/src'];
const SKIPPED_KEYS = new Set(['loc', 'extra', 'leadingComments', 'trailingComments', 'innerComments', 'errors']);
const SQL = /\b(SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|CREATE|ALTER|JOIN|VALUES|SET|ORDER BY|AND|COALESCE|REFERENCES|INTEGER|TEXT)\b/;

// Ispravne riječi koje se od druge riječi razlikuju samo kvačicom (npr. „sto“ i „što“, „nas“ i „naš“) i engleske riječi.
const HOMOGRAPHS = new Set(`djeluje dodjela dodjelu knjizi nas odlaze odluci popusta posti potpise povuci predlozi pretrazi prevuci price
  pus sta stampa stavku steci sto sum suma uci ulaze ulazu veze visa visi`.split(/\s+/));

const listFiles = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : listFiles(path);
  return /\.jsx?$/.test(name) ? [path] : [];
});

function readTexts(path) {
  const texts = [];
  const add = (node, text, kind) => {
    const isShown = kind || /\s/.test(text.trim()) || /^[A-ZČĆŠŽĐ]/.test(text);
    if (isShown && !SQL.test(text)) texts.push({ text, line: node.loc.start.line });
  };
  const walk = (node, parent) => {
    if (typeof node?.type !== 'string') return;
    if (node.type === 'StringLiteral' && !/Import|Export/.test(parent?.type ?? '')) add(node, node.value, false);
    if (node.type === 'TemplateElement') add(node, node.value.cooked ?? '', true);
    if (node.type === 'JSXText' && node.value.trim()) add(node, node.value, true);
    for (const [key, value] of Object.entries(node)) {
      if (SKIPPED_KEYS.has(key)) continue;
      if (Array.isArray(value)) value.forEach((child) => walk(child, node));
      else if (value && typeof value === 'object') walk(value, node);
    }
  };
  walk(parse(readFileSync(path, 'utf8'), { sourceType: 'module', plugins: ['jsx'] }).program, null);
  return texts;
}

const plain = (word) => word.toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/\p{M}/gu, '');
const hasMark = (word) => /[čćšžđ]/i.test(word);
// Riječ uz znakove _ / . # @ - ili = je ključ, putanja ili klasa, a ne tekst.
const listPlainWords = (text) => text.match(/(?<![\p{L}\d_./#@-])[A-Za-z]{3,}(?![\p{L}\d_/=]|-[a-z]|-$|\.[a-z])/gu) ?? [];

function collectPlayerTexts() {
  return SOURCES.flatMap((source) => listFiles(join(ROOT, source)))
    .flatMap((path) => readTexts(path).map((entry) => ({ ...entry, file: relative(ROOT, path) })));
}

function findPlainWords(texts, skipFile = /$^/) {
  const known = new Map();
  texts.forEach(({ text }) => (text.match(/\p{L}+/gu) ?? []).filter(hasMark).forEach((word) => known.set(plain(word), word.toLowerCase())));
  return texts.filter(({ file }) => !skipFile.test(file)).flatMap(({ text, file, line }) => listPlainWords(text)
    .filter((word) => known.has(word.toLowerCase()) && !HOMOGRAPHS.has(word.toLowerCase()))
    .map((word) => `${file}:${line} ${word} → ${known.get(word.toLowerCase())}`));
}

export { collectPlayerTexts, findPlainWords };
