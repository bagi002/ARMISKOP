// Jedna partija bez servera, sa AI-jem u svim državama (REQ-SW-1570, REQ-SW-1576):
//   node tools/mjerac-ekonomije/partija.mjs --kod <repo> --folder <folder> --sjeme 1 --potezi 40 [--scenario balkan-1997]
// Isti folder nastavlja partiju do većeg broja poteza.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { ucitajIgru } from './kod.mjs';
import { pripremiFolder } from './putanje.mjs';
import { snimi } from './snimak.mjs';

const OSNOVNI_SCENARIO = 'balkan-1950';

const verzijaKoda = (kod) => {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: kod, encoding: 'utf8' }).trim(); } catch { return 'nepoznata'; }
};

const upisi = (putanja, podaci) => {
  fs.writeFileSync(`${putanja}.tmp`, JSON.stringify(podaci));
  fs.renameSync(`${putanja}.tmp`, putanja);
};

async function novaPartija(igra, sjeme, scenario) {
  // Nasumičnost igre polazi od ID partije, pa sjeme pomjera brojač ID-jeva.
  if (sjeme) await igra.baza.run("INSERT INTO sqlite_sequence (name, seq) VALUES ('simulations', ?);", [sjeme]);
  const sim = await igra.nova.createSimulationFromTemplate({
    mapTemplateId: scenario, mode: 'single_player', players: [{ name: 'Mjerač' }], stateControl: { s0: 0 }
  });
  const id = Number(sim.id);
  const igrac = await igra.baza.all('SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NOT NULL;', [id]);
  await igra.baza.run('UPDATE simulation_states SET player_id = NULL WHERE simulation_id = ?;', [id]);
  for (const drzava of igrac) await igra.ai.bootstrapAiState(id, Number(drzava.id));
  return id;
}

// Bitke se obračunavaju po predlogu igre, kao kad ga igrač samo potvrdi.
async function odigrajPotez(igra, id) {
  const { battles } = await igra.potez.getNextTurnBattlePreviewRecord(id);
  const gubici = (strana) => strana.lossLines.map((red) => ({ stackId: red.stackId, lostQuantity: red.proposedLostQuantity }));
  await igra.potez.executeSimulationNextTurnRecord(id, {
    battleRounds: battles.map((bitka) => ({
      battleId: bitka.battleId, snapshotToken: bitka.snapshotToken, frontPositionAfter: bitka.proposedFrontPositionAfter,
      attackerLosses: gubici(bitka.attacker), defenderLosses: gubici(bitka.defender)
    }))
  });
}

async function odigraj({ kod, folder, sjeme, potezi, scenario = OSNOVNI_SCENARIO, javi = () => {} }) {
  const putanje = pripremiFolder(folder);
  const verzija = verzijaKoda(kod);
  const staro = fs.existsSync(putanje.stanje) ? JSON.parse(fs.readFileSync(putanje.stanje, 'utf8')) : null;
  if (staro && (staro.verzija !== verzija || staro.sjeme !== sjeme || staro.scenario !== scenario)) {
    throw new Error(`Folder ${folder} je od drugog stanja koda, sjemena ili scenarija. Izaberi novi folder.`);
  }
  process.env.ARMISKOP_DB_PATH = putanje.baza;
  const igra = await ucitajIgru(kod);
  await igra.baza.initializeDatabase();
  await igra.baza.run('PRAGMA synchronous = OFF;');
  const stanje = staro ?? { scenario, sjeme, verzija, simulacija: null, potez: 0, greske: 0, prekid: null, snimci: [] };
  if (!stanje.simulacija) {
    upisi(putanje.stanje, stanje);
    stanje.simulacija = await novaPartija(igra, sjeme, scenario);
    upisi(putanje.stanje, stanje);
  }
  const procitajPotez = async () => (await igra.baza.all('SELECT turn_number n FROM simulations WHERE id = ?;', [stanje.simulacija]))[0].n;
  const snimiAkoJeGodina = async () => {
    if (stanje.potez % 4 !== 0 || !stanje.potez || stanje.snimci.some((s) => s.potez === stanje.potez)) return;
    stanje.snimci.push(await snimi(igra, stanje.simulacija));
    upisi(putanje.stanje, stanje);
    javi(stanje.potez);
  };
  stanje.prekid = null;
  stanje.potez = await procitajPotez();
  await snimiAkoJeGodina();
  while (stanje.potez < potezi) {
    try {
      await odigrajPotez(igra, stanje.simulacija);
    } catch (greska) {
      stanje.prekid = { potez: stanje.potez, razlog: greska.message };
      break;
    }
    stanje.potez = await procitajPotez();
    await snimiAkoJeGodina();
  }
  upisi(putanje.stanje, stanje);
  return stanje;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { values } = parseArgs({ options: {
    kod: { type: 'string' }, folder: { type: 'string' }, sjeme: { type: 'string' }, potezi: { type: 'string' }, scenario: { type: 'string' }
  } });
  const ispisi = (tekst) => process.stdout.write(`[sjeme ${values.sjeme}] ${tekst}\n`);
  // Ispisi igre se ne prikazuju; greške AI faza se broje da se vide u izvještaju.
  let greske = 0;
  let prva = null;
  console.log = console.info = console.warn = () => {};
  console.error = (...dijelovi) => { greske += 1; prva ??= dijelovi.map((d) => d?.message ?? String(d)).join(' '); };
  const pocetak = Date.now();
  try {
    const stanje = await odigraj({
      kod: values.kod, folder: values.folder, sjeme: Number(values.sjeme), potezi: Number(values.potezi), scenario: values.scenario,
      javi: (potez) => ispisi(`potez ${potez}, ${Math.round((Date.now() - pocetak) / 1000)} s`)
    });
    if (greske) {
      stanje.greske += greske;
      stanje.prvaGreska ??= prva;
      fs.writeFileSync(pripremiFolder(values.folder).stanje, JSON.stringify(stanje));
      ispisi(`grešaka u AI fazama: ${greske}; prva: ${prva}`);
    }
    if (stanje.prekid) ispisi(`partija je stala na potezu ${stanje.prekid.potez}: ${stanje.prekid.razlog}`);
    process.exit(stanje.prekid ? 2 : 0);
  } catch (greska) {
    process.stderr.write(`${greska.stack}\n`);
    process.exit(1);
  }
}

export { odigraj };
