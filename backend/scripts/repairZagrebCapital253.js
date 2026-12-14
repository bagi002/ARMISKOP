import { all, run } from '../src/config/databaseConnection.js';
import { ensurePreferredCapitalSchema } from '../src/config/schemas/preferredCapitalSchema.js';
import { setStateCapitalCity } from '../src/repositories/simulationCityRepository.js';
import { findSimulationMap } from '../src/repositories/simulationMapRepository.js';
import { ensureCityCanBeCapital } from '../src/repositories/simulationStateCapitalRepository.js';
import { backupDatabase } from './liveCities/backupDatabase.js';

const SIMULATION = 253;
const TURN = 111;
const CROATIA = 1157;
const ZAGREB = 1256;

async function loadCity() {
  const [city] = await all(
    'SELECT id, name, map_cell AS cell, state_id AS stateId, is_capital FROM simulation_cities WHERE simulation_id = ? AND id = ?;',
    [SIMULATION, ZAGREB]
  );
  if (city?.name !== 'Zagreb' || city.stateId !== CROATIA) throw new Error('Hrvatska ne kontroliše Zagreb.');
  const map = await findSimulationMap(SIMULATION);
  const local = map?.landCells.indexOf(city.cell) ?? -1;
  if (local < 0 || Number(map.holders[local]) !== CROATIA) throw new Error('Mapa ne potvrđuje kontrolu nad Zagrebom.');
  await ensureCityCanBeCapital(SIMULATION, city);
  const [simulation] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [SIMULATION]);
  if (!city.is_capital && simulation?.turn_number !== TURN) throw new Error('Simulacija više nije na potezu 111.');
  return city;
}

async function main() {
  await run('PRAGMA busy_timeout = 5000;');
  if ((await loadCity()).is_capital) return console.log('Zagreb je već glavni grad.');
  console.log('Glavni grad Hrvatske vraća se iz Rijeke u Zagreb.');
  if (!process.argv.includes('--apply')) return;
  console.log(`Kopija baze: ${await backupDatabase('zagreb-130-253')}`);
  await run('BEGIN IMMEDIATE;');
  try {
    if (!(await loadCity()).is_capital) {
      await ensurePreferredCapitalSchema(run, all);
      await setStateCapitalCity(CROATIA, ZAGREB);
    }
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
