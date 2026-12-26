#!/usr/bin/env node
// Verzija i bilješke izdanja (REQ-SW-1468):
//   node ci/izdanje.mjs sljedeca minor     ispiše sljedeću verziju
//   node ci/izdanje.mjs podigni 2.26.0     upiše verziju u sve fajlove koji je nose
//   node ci/izdanje.mjs biljeske v2.25.0   ispiše izmjene od datog taga
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from './alati/fajlovi.mjs';

const VERSION = /^\d+\.\d+\.\d+$/;
const KINDS = ['major', 'minor', 'patch'];

function nextVersion(current, kind) {
  if (!VERSION.test(current)) throw new Error(`Neispravna verzija: ${current}`);
  const position = KINDS.indexOf(kind);
  if (position < 0) throw new Error(`Nepoznata vrsta izdanja: ${kind}. Vrste su ${KINDS.join(', ')}.`);
  return current.split('.').map(Number).map((part, index) => (index === position ? part + 1 : index > position ? 0 : part)).join('.');
}

function setPackageVersion(text, version, isLock) {
  const data = JSON.parse(text);
  data.version = version;
  if (isLock) data.packages[''].version = version;
  return `${JSON.stringify(data, null, 2)}\n`;
}

function setReadmeVersion(text, version) {
  const line = /(Trenutna verzija igre je \*\*)\d+\.\d+\.\d+(\*\*)/;
  if (!line.test(text)) throw new Error('README nema red „Trenutna verzija igre je“.');
  return text.replace(line, `$1${version}$2`);
}

function writeVersion(version, root = ROOT) {
  if (!VERSION.test(version)) throw new Error(`Neispravna verzija: ${version}`);
  const edit = (file, change) => writeFileSync(path.join(root, file), change(readFileSync(path.join(root, file), 'utf8')));
  edit('VERSION', () => `${version}\n`);
  edit('README.md', (text) => setReadmeVersion(text, version));
  for (const part of ['backend', 'frontend']) {
    edit(`${part}/package.json`, (text) => setPackageVersion(text, version, false));
    edit(`${part}/package-lock.json`, (text) => setPackageVersion(text, version, true));
  }
}

// Commit po tiketu je pravilo rada, pa su naslovi commit-a i spisak izmjena; više commit-a istog tiketa je jedan red.
function formatNotes(subjects, version) {
  const seen = new Set();
  const lines = subjects.filter((subject) => {
    if (/^(?:Pripremi izdanje|Izdanje \d|Merge )/.test(subject)) return false;
    const issue = /\(#\d+\)$/.exec(subject)?.[0] ?? subject;
    return !seen.has(issue) && seen.add(issue);
  });
  return `## Izmjene u ${version}\n\n${lines.map((line) => `- ${line}`).join('\n') || '- Bez novih izmjena.'}\n`;
}

const readVersion = () => readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim();

function main([command, value]) {
  if (command === 'sljedeca') return console.log(nextVersion(readVersion(), value));
  if (command === 'podigni') return writeVersion(value);
  if (command === 'biljeske') {
    const range = value ? `${value}..HEAD` : 'HEAD';
    const log = execFileSync('git', ['log', '--no-merges', '--reverse', '--format=%s', range], { cwd: ROOT, encoding: 'utf8' });
    return process.stdout.write(formatNotes(log.split('\n').filter(Boolean), readVersion()));
  }
  throw new Error('Komande su: sljedeca <major|minor|patch>, podigni <verzija>, biljeske <tag>.');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

export { formatNotes, nextVersion, setPackageVersion, setReadmeVersion };
