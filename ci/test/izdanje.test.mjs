import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { formatNotes, nextVersion, setPackageVersion, setReadmeVersion } from '../izdanje.mjs';

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');

test('sljedeća verzija po vrsti izdanja', () => {
  assert.equal(nextVersion('2.25.3', 'patch'), '2.25.4');
  assert.equal(nextVersion('2.25.3', 'minor'), '2.26.0');
  assert.equal(nextVersion('2.25.3', 'major'), '3.0.0');
  assert.throws(() => nextVersion('2.25', 'patch'), /Neispravna verzija/);
  assert.throws(() => nextVersion('2.25.3', 'mala'), /Nepoznata vrsta/);
});

test('verzija stoji u svim fajlovima i upis mijenja samo nju', () => {
  const current = read('VERSION').trim();
  for (const part of ['backend', 'frontend']) {
    for (const name of ['package.json', 'package-lock.json']) {
      const text = read(`${part}/${name}`);
      assert.equal(setPackageVersion(text, current, name.includes('lock')), text, `${part}/${name}`);
    }
  }
  const readme = read('README.md');
  assert.equal(setReadmeVersion(readme, current), readme);
  assert.match(setReadmeVersion(readme, '9.8.7'), /Trenutna verzija igre je \*\*9\.8\.7\*\*/);
});

test('bilješke imaju jedan red po tiketu, bez pripreme izdanja', () => {
  const notes = formatNotes(['Karta (#5)', 'Karta: ispravka (#5)', 'Pripremi izdanje ARMISKOP 2.0.0', 'Bez tiketa'], '2.1.0');
  assert.equal(notes, '## Izmjene u 2.1.0\n\n- Karta (#5)\n- Bez tiketa\n');
});
