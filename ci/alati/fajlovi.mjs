import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LEVELS = ['unit', 'integration', 'qa'];
const TEST_FILE = /^backend\/test\/(unit|integration|qa)\/[^/]+\.test\.js$/;

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const lines = (text) => text.split('\0').filter(Boolean);

// Praćeni i novi (još necommitovani) fajlovi, bez onih koji su obrisani na disku.
function listRepositoryFiles() {
  const deleted = new Set(lines(git('ls-files', '-z', '--deleted')));
  return [...new Set(lines(git('ls-files', '-z', '--cached', '--others', '--exclude-standard')))]
    .filter((file) => !deleted.has(file));
}

// Izmjene grane u odnosu na zajedničkog pretka sa `base`, zajedno sa necommitovanim radom.
// Preimenovanje se vidi kao brisanje i dodavanje, pa pogađa i stare i nove korisnike fajla.
function listChanges(base) {
  const ancestor = git('merge-base', base, 'HEAD').trim();
  const fields = lines(git('diff', '-z', '--name-status', '--no-renames', ancestor));
  const changes = [];
  for (let index = 0; index < fields.length; index += 2) {
    changes.push({ file: fields[index + 1], deleted: fields[index] === 'D' });
  }
  const known = new Set(changes.map((change) => change.file));
  lines(git('ls-files', '-z', '--others', '--exclude-standard'))
    .filter((file) => !known.has(file))
    .forEach((file) => changes.push({ file, deleted: false }));
  return changes;
}

const levelOf = (file) => TEST_FILE.exec(file)?.[1] ?? null;

export { LEVELS, ROOT, levelOf, listChanges, listRepositoryFiles };
