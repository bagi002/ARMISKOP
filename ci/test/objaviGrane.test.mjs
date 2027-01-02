import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../objavi-grane.sh', import.meta.url));

// Udaljeni repo, kopija u kojoj workflow priprema izdanje i kopija drugog agenta koji u to vrijeme radi na dev-u.
function prepare(context) {
  const root = mkdtempSync(path.join(tmpdir(), 'izdanje-grane-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (folder, ...args) => execFileSync('git', args, { cwd: path.join(root, folder), encoding: 'utf8', stdio: 'pipe' }).trim();
  const clone = (name) => {
    git('', 'clone', '--quiet', 'udaljeni', name);
    git(name, 'config', 'user.name', 'Proba');
    git(name, 'config', 'user.email', 'proba@example.invalid');
  };
  const commit = (folder, file, text) => {
    writeFileSync(path.join(root, folder, file), text);
    git(folder, 'add', file);
    git(folder, 'commit', '--quiet', '-m', `${file} ${text}`);
  };
  git('', 'init', '--quiet', '--bare', '--initial-branch=main', 'udaljeni');
  clone('tok');
  git('tok', 'switch', '--quiet', '-C', 'main');
  commit('tok', 'VERSION', '1.0.0');
  git('tok', 'push', '--quiet', 'origin', 'main', 'main:dev');
  clone('agent');
  git('tok', 'switch', '--quiet', '-c', 'dev-izdanje');
  commit('tok', 'VERSION', '1.0.1');
  git('tok', 'switch', '--quiet', '-c', 'main-izdanje', 'origin/main');
  git('tok', 'merge', '--quiet', '--no-ff', 'dev-izdanje', '-m', 'Izdanje 1.0.1');
  git('tok', 'tag', 'v1.0.1');
  const publish = () => spawnSync('bash', [SCRIPT, '1.0.1'], { cwd: path.join(root, 'tok'), encoding: 'utf8', env: { ...process.env, CEKANJE: '0' } });
  const show = (ref) => git('udaljeni', 'show', ref);
  return { git, commit, publish, show };
}

test('REQ-SW-1468: bez novih izmjena dev i main dobijaju izdanje', (context) => {
  const { publish, show, git } = prepare(context);
  const result = publish();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(show('main:VERSION'), '1.0.1');
  assert.equal(show('dev:VERSION'), '1.0.1');
  assert.equal(git('udaljeni', 'rev-parse', 'v1.0.1'), git('udaljeni', 'rev-parse', 'main'));
});

test('REQ-SW-1468: izmjena na dev-u tokom provjera ne prekida izdanje i ne ulazi u njega', (context) => {
  const { git, commit, publish, show } = prepare(context);
  git('agent', 'switch', '--quiet', 'dev');
  commit('agent', 'novo.txt', 'kasnije');
  git('agent', 'push', '--quiet', 'origin', 'dev');
  const result = publish();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(show('dev:VERSION'), '1.0.1');
  assert.equal(show('dev:novo.txt'), 'kasnije');
  assert.throws(() => show('main:novo.txt'));
});

test('REQ-SW-1468: promijenjen main prekida objavu i ništa se ne šalje', (context) => {
  const { git, commit, publish, show } = prepare(context);
  git('agent', 'switch', '--quiet', 'main');
  commit('agent', 'hitno.txt', 'main');
  git('agent', 'push', '--quiet', 'origin', 'main');
  const result = publish();
  assert.equal(result.status, 1);
  assert.match(result.stdout, /main se promijenio/);
  assert.equal(show('dev:VERSION'), '1.0.0');
  assert.throws(() => git('udaljeni', 'rev-parse', '--verify', 'v1.0.1'));
});
