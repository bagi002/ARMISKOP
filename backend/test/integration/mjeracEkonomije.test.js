// REQ-SW-1570, REQ-SW-1576: isti scenario i sjeme daju isti ishod, a mjerenje ne mijenja partiju.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ucitajIgru } from '../../../tools/mjerac-ekonomije/kod.mjs';
import { odigraj } from '../../../tools/mjerac-ekonomije/partija.mjs';
import { snimi } from '../../../tools/mjerac-ekonomije/snimak.mjs';

const kod = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mjerac-det-'));

test('REQ-SW-1576: dvije partije istog sjemena su iste, a snimak samo čita', async () => {
  execFileSync(process.execPath, [path.join(kod, 'tools/mjerac-ekonomije/partija.mjs'),
    '--kod', kod, '--folder', path.join(folder, 'prva'), '--sjeme', '3', '--potezi', '4'], { stdio: 'pipe' });
  const prva = JSON.parse(fs.readFileSync(path.join(folder, 'prva', 'stanje.json'), 'utf8'));

  process.env.ARMISKOP_DB_PATH = path.join(folder, 'druga', 'partija.sqlite');
  const druga = await odigraj({ kod, folder: path.join(folder, 'druga'), sjeme: 3, potezi: 4 });
  const { getDatabasePath } = await import('../../src/config/database.js');
  assert.equal(getDatabasePath(), fs.realpathSync(path.join(folder, 'druga', 'partija.sqlite')));

  assert.equal(prva.snimci.length, 1);
  assert.ok(prva.snimci[0].drzave.every((drzava) => drzava.godisnji > 0));
  assert.deepEqual(druga.snimci, prva.snimci);

  const igra = await ucitajIgru(kod);
  const izmjene = async () => (await igra.baza.all('SELECT total_changes() n;'))[0].n;
  const prije = await izmjene();
  assert.deepEqual(await snimi(igra, druga.simulacija), druga.snimci[0]);
  assert.equal(await izmjene(), prije);
});
