#!/usr/bin/env node
// Dodaje istorijske gradove u partiju u toku (REQ-SW-712) iz scripts/maps/cities/<fajl>.json.
// Bez --apply samo ispisuje plan. Sa --apply pravi kopiju baze u data/backups i upisuje sve u jednoj transakciji.
// Pokretanje: node backend/scripts/addSimulationCities.js <simulationId> balkan-1997-live [--apply | --json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveCityEmployment } from '../../shared/economy/index.js';
import { all, run } from '../src/config/databaseConnection.js';
import { insertCity, listSimulationCities, listSimulationFactories } from '../src/repositories/simulationCityRepository.js';
import { loadCityCompositions, writeCityComposition } from '../src/repositories/simulationCityNationalityRepository.js';
import { saveBirthShares } from '../src/repositories/nationality/cityBirthShareRepository.js';
import { findSimulationMap } from '../src/repositories/simulationMapRepository.js';
import { withTransaction } from '../src/repositories/simulationWarWriteHelpers.js';
import { backupDatabase } from './liveCities/backupDatabase.js';
import { planLiveCities } from './liveCities/planLiveCities.js';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

async function loadInput(simulationId, source) {
  const map = await findSimulationMap(simulationId);
  if (!map) throw new Error(`Simulacija ${simulationId} nema mapu.`);
  const shares = await all('SELECT id, skilled_share, expert_share FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const education = new Map(shares.map((row) => [Number(row.id), row]));
  const cities = (await listSimulationCities(simulationId)).map((city) => ({
    ...city,
    skilledShare: Number(education.get(city.id)?.skilled_share ?? 0.3),
    expertShare: Number(education.get(city.id)?.expert_share ?? 0.1)
  }));
  const factories = await listSimulationFactories(simulationId);
  const unemployedByCity = new Map(cities.map((city) => [
    city.id, resolveCityEmployment(city.population, factories.filter((factory) => factory.cityId === city.id)).unemployed
  ]));
  const regular = await all(
    `SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 AND COALESCE(is_confederation, 0) = 0
       AND absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const airBases = await all('SELECT map_cell FROM simulation_air_bases WHERE simulation_id = ?;', [simulationId]);
  const stateRows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  const catalog = await all('SELECT id, catalog_key FROM simulation_nationalities WHERE simulation_id = ?;', [simulationId]);
  const fertilityFile = path.join(SCRIPT_DIR, 'maps', 'nationalities', `${source.mapId ?? 'balkan-1997'}.json`);
  return {
    map, cities, source, unemployedByCity,
    compositions: await loadCityCompositions(simulationId),
    usedCells: airBases.map((row) => Number(row.map_cell)),
    regularStateIds: new Set(regular.map((row) => Number(row.id))),
    stateIdByName: new Map(stateRows.map((row) => [row.name, Number(row.id)])),
    natIdByKey: new Map(catalog.map((row) => [row.catalog_key, Number(row.id)])),
    fertility: fs.existsSync(fertilityFile) ? readJson(fertilityFile).fertility ?? {} : {}
  };
}

function printPlan(plan, stateNames) {
  console.log(`Projekcija: srednje odstupanje ${plan.residual.toFixed(2)} jedinica.`);
  const byState = new Map();
  plan.newCities.forEach((city) => byState.set(city.stateId, [...(byState.get(city.stateId) ?? []), city]));
  byState.forEach((list, stateId) => {
    console.log(`\n${stateNames.get(stateId)} (+${list.length}):`);
    list.forEach((city) => console.log(`  ${city.name.padEnd(20)} celija ${city.cell}  stanovnika ${city.population}${city.offset > 2.5 ? `  (odstupanje ${city.offset.toFixed(1)})` : ''}`));
  });
  console.log(`\nDonori: ${plan.donorUpdates.length} gradova daju nezaposlene.`);
  plan.skipped.forEach((entry) => console.log(`Preskoceno: ${entry}`));
}

async function applyPlan(simulationId, plan) {
  console.log(`Kopija baze: ${await backupDatabase(`cities-${simulationId}`)}`);
  await withTransaction(async () => {
    for (const donor of plan.donorUpdates) {
      await run('UPDATE simulation_cities SET population = ? WHERE id = ?;', [donor.population, donor.id]);
      await writeCityComposition(simulationId, donor.id, donor.composition);
    }
    for (const city of plan.newCities) {
      const cityId = await insertCity(simulationId, city.stateId, {
        name: city.name, cell: city.cell, isCapital: false, population: city.population, infrastructure: city.infrastructure
      });
      await run('UPDATE simulation_cities SET skilled_share = ?, expert_share = ? WHERE id = ?;', [city.skilledShare, city.expertShare, cityId]);
      await writeCityComposition(simulationId, cityId, city.composition);
      await saveBirthShares(simulationId, cityId, city.birthShares);
    }
  });
  console.log(`Upisano ${plan.newCities.length} gradova.`);
}

async function main() {
  const [simulationArg, sourceName, flag] = process.argv.slice(2);
  const simulationId = Number(simulationArg);
  if (!Number.isInteger(simulationId) || !sourceName) throw new Error('Upotreba: addSimulationCities.js <simulationId> <izvor> [--apply]');
  const source = readJson(path.join(SCRIPT_DIR, 'maps', 'cities', `${sourceName}.json`));
  const input = await loadInput(simulationId, source);
  const plan = planLiveCities(input);
  const states = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  printPlan(plan, new Map(states.map((row) => [Number(row.id), row.name])));
  if (flag === '--apply') await applyPlan(simulationId, plan);
  else if (flag === '--json') {
    console.log(`JSON:${JSON.stringify(plan.newCities.map(({ name, stateId, cell, population }) => ({ name, stateId, cell, population })))}`);
  } else console.log('\nSamo plan; za upis dodaj --apply (ili --json za pregled).');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
