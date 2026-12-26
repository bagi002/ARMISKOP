import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { resolveActionToasts } from '../../../frontend/src/utils/actionToastUi.js';

// UI-11 (REQ-SW-592): ishod akcije kao Toast, bez potvrda i upozorenja pregledaca u frontendu.
test('toast se salje samo kada se poruka pojavi ili promijeni', () => {
  assert.deepEqual(resolveActionToasts({ notice: '', error: '' }, { notice: '', error: '' }), []);
  const success = resolveActionToasts({ notice: '', error: '' }, { notice: 'Sacuvano.', error: '' });
  assert.equal(success.length, 1);
  assert.equal(success[0].tone, 'green');
  assert.equal(success[0].message, 'Sacuvano.');
  assert.equal(success[0].duration, 2200);
  assert.deepEqual(resolveActionToasts({ notice: 'Sacuvano.', error: '' }, { notice: 'Sacuvano.', error: '' }), []);
  const failure = resolveActionToasts({ notice: '', error: '' }, { notice: '', error: 'Nema novca.' }, { errorTitle: 'Odbijeno' });
  assert.deepEqual(failure, [{ tone: 'red', title: 'Odbijeno', message: 'Nema novca.' }]);
});

function listSources(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return listSources(path);
    return /\.(jsx?|tsx?)$/.test(entry) ? [path] : [];
  });
}

test('frontend nema window.confirm ni alert(', () => {
  const root = new URL('../../../frontend/src', import.meta.url).pathname;
  const offenders = listSources(root).filter((path) => /window\.confirm|(^|[^\w.])alert\(/m.test(readFileSync(path, 'utf8')));
  assert.deepEqual(offenders, []);
});

test('stari modali (modal-overlay) su zamijenjeni GameModal-om', () => {
  const root = new URL('../../../frontend/src', import.meta.url).pathname;
  const offenders = listSources(root).filter((path) => readFileSync(path, 'utf8').includes('modal-overlay'));
  assert.deepEqual(offenders, []);
});
