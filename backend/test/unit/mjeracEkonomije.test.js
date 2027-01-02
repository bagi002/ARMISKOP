// REQ-SW-1571, REQ-SW-1573, REQ-SW-1574, REQ-SW-1577: mjerač ekonomije bez baze.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { posljednjiEur } from '../../../tools/mjerac-ekonomije/posljednjiEur.mjs';
import { pripremiFolder, provjeriPutanju } from '../../../tools/mjerac-ekonomije/putanje.mjs';
import { sazmi } from '../../../tools/mjerac-ekonomije/sazetak.mjs';
import { uporedi } from '../../../tools/mjerac-ekonomije/uporedi.mjs';
import { ispisi } from '../../../tools/mjerac-ekonomije/ispis.mjs';

const ziva = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');
const privremeni = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mjerac-test-'));

test('REQ-SW-1571: odbija živu bazu, i preko prečice', () => {
  assert.throws(() => provjeriPutanju(ziva), /backend\/data/);
  assert.throws(() => pripremiFolder(path.join(ziva, 'mjerenje')), /backend\/data/);
  const precica = path.join(privremeni(), 'precica');
  fs.symlinkSync(ziva, precica);
  assert.throws(() => pripremiFolder(precica), /backend\/data/);
  assert.equal(fs.existsSync(path.join(ziva, 'mjerenje')), false);
});

test('REQ-SW-1571: tuđu bazu u izlaznom folderu ne dira', () => {
  const folder = privremeni();
  fs.writeFileSync(path.join(folder, 'partija.sqlite'), '');
  assert.throws(() => pripremiFolder(folder), /mjerač nije napravio/);
});

test('REQ-SW-1574: posljednji EUR je omjer koraka na kojem se potroši godišnji prihod', () => {
  const koraci = [{ cost: 100, value: 20 }, { cost: 100, value: 300 }, { cost: 100, value: 50 }];
  assert.deepEqual(posljednjiEur(koraci, 200), { vrijednost: 0.5, isplativUdio: 0.5 });
  assert.equal(posljednjiEur(koraci, 250).vrijednost, 0.2);
  assert.equal(posljednjiEur(koraci, 1000).vrijednost, 0, 'nema dovoljno ulaganja za cijeli prihod');
  assert.equal(posljednjiEur([], 100).vrijednost, 0);
});

// Dvije godine sa jednom državom; prihod raste 10 % godišnje.
function partija(sjeme, mnozilac = 1) {
  const drzava = (godisnji, euro) => ({
    id: 7, naziv: 'A', godisnji, prihod: { porez: godisnji }, ostalo: {}, vojniPoeni: 10, trosakVojske: 5,
    inzenjeri: { ukupno: 4, zbirNivoa: 8, nezaposleni: 1, mjesta: { fabrika: 3 }, slobodna: {}, fabrikeSa: 1, fabrikeBez: 0 },
    tehnologija: null, posljednjiEur: { vrijednost: euro, isplativUdio: 0.5 }
  });
  const snimak = (godina, iznos, euro) => ({ potez: (godina - 1945) * 4, godina, imaTehnologije: false, drzave: [drzava(iznos, euro)] });
  return {
    verzija: 'abc', scenario: 's', sjeme, potez: 28, greske: 0, prekid: null,
    snimci: [snimak(1950, 1e6, 0.2), snimak(1954, 1e6, 0.2), snimak(1960, Math.round(1e6 * 1.1 ** 6 * mnozilac), 0.15)]
  };
}

test('REQ-SW-1572: sažetak računa prosjek sjemena i rast po periodima', () => {
  const sazetak = sazmi([partija(1), partija(2)]);
  assert.equal(sazetak.godine.at(-1).drzave.A.godisnji > 0, true);
  assert.equal(sazetak.rast.find((r) => r.period === '1954-1960').svijet, 10);
  assert.equal(sazetak.godine.at(-1).zbir.eurProsjek, 0.15);
  assert.match(ispisi(sazetak), /Tehnologije i istraživača još nema/);
});

test('REQ-SW-1572: preimenovana država ostaje jedna kolona', () => {
  const preimenovana = partija(1);
  preimenovana.snimci.at(-1).drzave[0].naziv = 'B';
  assert.deepEqual(Object.keys(sazmi([preimenovana]).godine.at(-1).drzave), ['A']);
});

test('REQ-SW-1577: poređenje ispisuje razliku samo za ista sjemena', () => {
  const prije = sazmi([partija(1)]);
  assert.match(uporedi(prije, sazmi([partija(1, 2)])), /\+100\.0 %/);
  assert.throws(() => uporedi(prije, sazmi([partija(2)])), /istim sjemenima/);
});
