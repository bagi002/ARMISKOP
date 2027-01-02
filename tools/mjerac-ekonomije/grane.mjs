#!/usr/bin/env node
// Koliko EUR po potezu vrijedi sljedeći nivo svake grane, po državi (REQ-SW-1702):
//   node tools/mjerac-ekonomije/grane.mjs --folder <folder> --sjeme 1 [--kod <repo>] [--godine 1955,1970,1985]
// Partija u folderu se odigra do tražene godine (ili nastavi), pa se čita njen snimak u bazi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { odigraj } from './partija.mjs';
import { GODINE_GRANA } from './registar.mjs';

const POCETNA_GODINA = 1945;
const median = (niz) => {
  const red = [...niz].sort((a, b) => a - b);
  return (red[Math.floor((red.length - 1) / 2)] + red[Math.ceil((red.length - 1) / 2)]) / 2;
};

// Vrijednosti za stanje u bazi: države sa bar 1 gradom, od najmanje do najveće po stanovništvu.
async function izmjeriGrane(kod, simulationId) {
  const uvoz = (dio) => import(pathToFileURL(path.join(kod, dio)).href);
  const { all } = await uvoz('backend/src/config/database.js');
  const { loadScienceContext } = await uvoz('backend/src/services/science/scienceContext.js');
  const nauka = await uvoz('shared/science/index.js');
  const context = await loadScienceContext(simulationId);
  const imena = new Map((await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]))
    .map((red) => [Number(red.id), red.name]));
  const redovi = [];
  for (const [vlasnik, stanovnika] of [...context.population].sort((a, b) => a[1] - b[1])) {
    const osnove = await context.loadBases(vlasnik);
    const grane = Object.fromEntries(nauka.TECHNOLOGY_BRANCHES.map(({ key }) => {
      const nivo = context.technology.get(vlasnik)?.[key]?.level ?? 0;
      return [key, { nivo, vrijednost: nauka.resolveBranchLevelValue(key, osnove, nivo) }];
    }));
    redovi.push({ drzava: imena.get(vlasnik), stanovnika, grane });
  }
  return redovi;
}

function tabela(godina, redovi) {
  const kljucevi = Object.keys(redovi[0]?.grane ?? {});
  const linije = [`### ${godina} (EUR po potezu za sljedeći nivo; u zagradi sadašnji nivo)`, '',
    `| Država | Stanovnika | ${kljucevi.join(' | ')} | najbolja | najbolja / srednja |`, `|---|---:|${kljucevi.map(() => '---:|').join('')}---|---:|`];
  redovi.forEach(({ drzava, stanovnika, grane }) => {
    const vrijednosti = kljucevi.map((k) => grane[k].vrijednost);
    const najveca = Math.max(...vrijednosti);
    const najbolja = najveca > 0 ? kljucevi[vrijednosti.indexOf(najveca)] : '-';
    const odnos = median(vrijednosti) > 0 ? (najveca / median(vrijednosti)).toFixed(1) : '-';
    linije.push(`| ${drzava} | ${stanovnika} | ${kljucevi.map((k) => `${Math.round(grane[k].vrijednost)} (${grane[k].nivo})`).join(' | ')} | ${najbolja} | ${odnos} |`);
  });
  return linije.join('\n');
}

async function main() {
  const { values } = parseArgs({ options: {
    kod: { type: 'string', default: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') },
    folder: { type: 'string' }, sjeme: { type: 'string', default: '1' }, godine: { type: 'string', default: GODINE_GRANA.join(',') }
  } });
  if (!values.folder) throw new Error('--folder je obavezan.');
  const izlaz = [];
  const podaci = {};
  const log = console.log;
  console.log = console.info = console.warn = console.error = () => {};
  for (const godina of values.godine.split(',').map(Number)) {
    const stanje = await odigraj({ kod: path.resolve(values.kod), folder: values.folder, sjeme: Number(values.sjeme), potezi: (godina - POCETNA_GODINA) * 4 });
    if (stanje.prekid) throw new Error(`Partija je stala na potezu ${stanje.prekid.potez}: ${stanje.prekid.razlog}`);
    podaci[godina] = await izmjeriGrane(path.resolve(values.kod), stanje.simulacija);
    izlaz.push(tabela(godina, podaci[godina]));
    fs.writeFileSync(path.join(values.folder, 'grane.json'), JSON.stringify(podaci, null, 1));
    fs.writeFileSync(path.join(values.folder, 'grane.md'), `${izlaz.join('\n\n')}\n`);
    log(izlaz.at(-1));
  }
  process.exit(0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((greska) => {
    process.stderr.write(`${greska.stack}\n`);
    process.exit(1);
  });
}

export { izmjeriGrane, tabela };
