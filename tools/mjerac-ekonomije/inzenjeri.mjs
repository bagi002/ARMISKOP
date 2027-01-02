// Inženjeri po vrsti mjesta, slobodna mjesta, nezaposleni i nivo (REQ-SW-1575).
import { TEHNOLOGIJA, VRSTE_MJESTA } from './registar.mjs';

const kolone = async (all, tabela) => new Set((await all(`PRAGMA table_info(${tabela});`)).map((red) => red.name));

async function snimiInzenjere(all, simulationId, jedinica) {
  const imaKolonu = await kolone(all, 'simulation_engineers');
  const vrste = VRSTE_MJESTA.filter((vrsta) => vrsta.tabela || imaKolonu.has(vrsta.kolona));
  const polja = vrste.filter((vrsta) => vrsta.kolona).map((vrsta) => `e.${vrsta.kolona}`).join(', ');
  const redovi = await all(`SELECT e.work_state_id drzava, e.level nivo, p.engineer_id vlada, ${polja}
    FROM simulation_engineers e LEFT JOIN simulation_government_posts p ON p.engineer_id = e.id WHERE e.simulation_id = ?;`, [simulationId]);
  const stanje = new Map();
  const uzmi = (id) => {
    if (!stanje.has(id)) stanje.set(id, { ukupno: 0, zbirNivoa: 0, nezaposleni: 0, mjesta: {}, slobodna: {}, fabrikeSa: 0, fabrikeBez: 0 });
    return stanje.get(id);
  };
  for (const red of redovi) {
    const drzava = uzmi(jedinica(red.drzava));
    drzava.ukupno += 1;
    drzava.zbirNivoa += red.nivo;
    const vrsta = vrste.find((v) => {
      if (v.tabela) return red.vlada !== null;
      // Više vrsta dijeli kolonu vrste mjesta, pa se razlikuju po vrijednosti.
      return v.vrijednost ? red[v.kolona] === v.vrijednost : red[v.kolona] !== null;
    });
    if (vrsta) drzava.mjesta[vrsta.kljuc] = (drzava.mjesta[vrsta.kljuc] ?? 0) + 1;
    else drzava.nezaposleni += 1;
  }
  for (const vrsta of vrste.filter((v) => v.kapacitet)) {
    for (const red of await all(vrsta.kapacitet, [simulationId])) {
      const drzava = uzmi(jedinica(red.drzava));
      drzava.slobodna[vrsta.kljuc] = (drzava.slobodna[vrsta.kljuc] ?? 0) + Number(red.mjesta);
    }
  }
  for (const drzava of stanje.values()) {
    for (const kljuc of Object.keys(drzava.slobodna)) drzava.slobodna[kljuc] -= drzava.mjesta[kljuc] ?? 0;
  }
  const fabrike = await all(`SELECT c.state_id drzava, EXISTS(SELECT 1 FROM simulation_engineers e WHERE e.factory_id = f.id) puna
    FROM simulation_factories f JOIN simulation_cities c ON c.id = f.city_id WHERE c.simulation_id = ?;`, [simulationId]);
  for (const red of fabrike) uzmi(jedinica(red.drzava))[red.puna ? 'fabrikeSa' : 'fabrikeBez'] += 1;
  return stanje;
}

// Nivo grana po državi, ili null dok tehnologije nema u igri. Istraživači su inženjeri u naučnim centrima.
async function snimiTehnologiju(all, simulationId, jedinica) {
  const { tabela, drzava, grana, nivo } = TEHNOLOGIJA;
  if (!(await kolone(all, tabela)).size) return null;
  const redovi = await all(`SELECT t.${drzava} drzava, t.${grana} grana, t.${nivo} nivo FROM ${tabela} t
    JOIN simulation_states s ON s.id = t.${drzava} WHERE s.simulation_id = ?;`, [simulationId]);
  const stanje = new Map();
  for (const red of redovi) {
    const id = jedinica(red.drzava);
    const grane = stanje.get(id) ?? {};
    grane[red.grana] = Math.max(grane[red.grana] ?? 0, red.nivo);
    stanje.set(id, grane);
  }
  return stanje;
}

export { snimiInzenjere, snimiTehnologiju };
