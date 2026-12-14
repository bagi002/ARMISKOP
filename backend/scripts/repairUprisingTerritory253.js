import { all, run } from '../src/config/databaseConnection.js';
import { findSimulationMap, saveMapOwnership } from '../src/repositories/simulationMapRepository.js';
import { moveTerritoryKm2 } from '../src/repositories/simulationAlliedTerritoryRepository.js';
import { syncSimulationCities } from '../src/repositories/simulationCitySeedRepository.js';
import { listConfederationUprisings } from '../src/repositories/confederation/uprisingConfederationRepository.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

// Issue #149 (REQ-SW-771), partija 253: celije napadnute republike koje je SFRJ greskom oduzela ustanicima,
// iako nije u ratu sa njima, vracaju se ustanicima. Bez --apply samo ispisuje plan.
// Pokrenuti dok je igra ugasena i prije sljedeceg poteza (poslije poteza celije su vec predate republici).
const SIMULATION = 253;

async function planRepair() {
  const uprising = (await listConfederationUprisings(SIMULATION, { activeOnly: true }))
    .find((entry) => entry.stillOpposed && !entry.federationParticipated);
  const map = await findSimulationMap(SIMULATION);
  if (!uprising || !map) return null;
  const locals = [];
  map.holders.forEach((holder, local) => {
    if (Number(holder) === Number(uprising.confederationId) && Number(map.officials[local]) === Number(uprising.targetId)) locals.push(local);
  });
  return locals.length ? { map, uprising, locals } : null;
}

async function applyRepair({ map, uprising, locals }) {
  await run('BEGIN IMMEDIATE;');
  try {
    locals.forEach((local) => { map.holders[local] = Number(uprising.rebelId); });
    await saveMapOwnership(map);
    await moveTerritoryKm2(uprising.confederationId, uprising.rebelId, locals.length * map.cellKm2);
    await syncSimulationCities(SIMULATION);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function main() {
  await run('PRAGMA foreign_keys = ON;');
  await run('PRAGMA busy_timeout = 5000;');
  const plan = await planRepair();
  if (!plan) {
    console.log('Nema celija za povratak ustanicima.');
    return;
  }
  const [rebel] = await all('SELECT name FROM simulation_states WHERE id = ?;', [plan.uprising.rebelId]);
  console.log(`${plan.uprising.confederationName} -> ${rebel.name}: ${plan.locals.length} celija.`);
  if (!process.argv.includes('--apply')) return;
  console.log(`Kopija baze: ${await backupDatabase('teritorija-ustanika-149-253')}`);
  await applyRepair(plan);
  console.log('Teritorija je vracena ustanicima.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
