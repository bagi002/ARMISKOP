import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

// Ploča je visoka koliko i sadržaj, a pravilo stoji na jednom mjestu (REQ-SW-1443, Issue #898).
const styles = new URL('../../../frontend/src/styles/', import.meta.url);
const read = (name) => readFileSync(new URL(name, styles), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test('zajednički stil skuplja ploču na sadržaj, a mapu i grafikon ostavlja pune', () => {
  const css = read('ks-layout.css');
  assert.match(css, /\.ks-plate \{ align-self: start; max-height: 100%; \}/);
  assert.match(css, /\.ks-plate\.is-fill \{ align-self: stretch; \}/);
});

test('nijedan ekran nema svoj izuzetak za visinu ploče', () => {
  const offenders = readdirSync(styles).filter((name) => name.endsWith('.css') && name !== 'ks-layout.css')
    .filter((name) => /\.ks-plate[^{},]*\{[^}]*(align-self|(?<!max-|min-)height:)/.test(read(name)));
  assert.deepEqual(offenders, []);
});
