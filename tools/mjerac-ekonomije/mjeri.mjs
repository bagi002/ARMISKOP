#!/usr/bin/env node
// Mjerač ekonomije (REQ-SW-1570, REQ-SW-1576, REQ-SW-1577):
//   node tools/mjerac-ekonomije/mjeri.mjs --kratko
//   node tools/mjerac-ekonomije/mjeri.mjs --potezi 200 --sjemena 1,2 --izlaz <folder>
//   ... --scenario balkan-1997 (inače balkan-1950, Balkanika)
//   ... --kod <drugi worktree> --osnova <worktree prije izmjene>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ispisi } from './ispis.mjs';
import { provjeriPutanju } from './putanje.mjs';
import { sazmi } from './sazetak.mjs';
import { uporedi } from './uporedi.mjs';

const ovaj = path.dirname(fileURLToPath(import.meta.url));

function procitajOpcije(argumenti) {
  const { values } = parseArgs({ args: argumenti, options: {
    kod: { type: 'string', default: path.resolve(ovaj, '../..') }, osnova: { type: 'string' }, potezi: { type: 'string' },
    sjemena: { type: 'string' }, izlaz: { type: 'string' }, paralelno: { type: 'string' }, scenario: { type: 'string' }, kratko: { type: 'boolean', default: false }
  } });
  const potezi = Number(values.potezi ?? (values.kratko ? 16 : 200));
  const sjemena = (values.sjemena ?? (values.kratko ? '1' : '1,2')).split(',').map(Number);
  const paralelno = Number(values.paralelno ?? Math.max(1, os.availableParallelism() - 1));
  if (!Number.isInteger(potezi) || potezi < 4) throw new Error('--potezi je cijeli broj, najmanje 4.');
  if (sjemena.some((s) => !Number.isInteger(s) || s < 0) || new Set(sjemena).size !== sjemena.length) {
    throw new Error('--sjemena su različiti cijeli brojevi odvojeni zarezom.');
  }
  if (!Number.isInteger(paralelno) || paralelno < 1) throw new Error('--paralelno je cijeli broj, najmanje 1.');
  const izlaz = values.izlaz ?? fs.mkdtempSync(path.join(os.tmpdir(), 'mjerac-ekonomije-'));
  return { ...values, kod: path.resolve(values.kod), potezi, sjemena, paralelno, izlaz: provjeriPutanju(izlaz) };
}

// Svaka partija je poseban proces jer igra otvara bazu pri uvozu. Izlaz 2 = partija prekinuta, ali sačuvana.
function pokreni(argumenti) {
  return new Promise((resolve, reject) => {
    const dijete = spawn(process.execPath, [path.join(ovaj, 'partija.mjs'), ...argumenti], { stdio: 'inherit' });
    dijete.on('error', reject);
    dijete.on('close', (kod) => (kod === 0 || kod === 2 ? resolve() : reject(new Error(`Partija nije uspjela (izlaz ${kod}).`))));
  });
}

async function izmjeri(kod, folder, { potezi, sjemena, paralelno, scenario }) {
  const red = [...sjemena];
  const radnik = async () => {
    for (let sjeme = red.shift(); sjeme !== undefined; sjeme = red.shift()) {
      await pokreni(['--kod', kod, '--folder', path.join(folder, `sjeme-${sjeme}`), '--sjeme', String(sjeme), '--potezi', String(potezi),
        ...(scenario ? ['--scenario', scenario] : [])]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(paralelno, sjemena.length) }, radnik));
  const sazetak = sazmi(sjemena.map((sjeme) => JSON.parse(fs.readFileSync(path.join(folder, `sjeme-${sjeme}`, 'stanje.json'), 'utf8'))));
  fs.writeFileSync(path.join(folder, 'sazetak.json'), JSON.stringify(sazetak, null, 1));
  fs.writeFileSync(path.join(folder, 'izvjestaj.md'), `${ispisi(sazetak)}\n`);
  return sazetak;
}

async function main() {
  const opcije = procitajOpcije(process.argv.slice(2));
  const { izlaz, kod, osnova } = opcije;
  const poslije = await izmjeri(kod, osnova ? path.join(izlaz, 'poslije') : izlaz, opcije);
  console.log(`\n${ispisi(poslije)}`);
  if (osnova) {
    const razlika = uporedi(await izmjeri(path.resolve(osnova), path.join(izlaz, 'prije'), opcije), poslije);
    fs.writeFileSync(path.join(izlaz, 'razlika.md'), `${razlika}\n`);
    console.log(`\n${razlika}`);
  }
  console.log(`\nIzlaz: ${izlaz}`);
}

main().catch((greska) => {
  console.error(greska.message);
  process.exit(1);
});
