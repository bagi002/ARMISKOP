import { all } from '../../config/database.js';
import { allocateLargestRemainder } from '../../../../shared/economy/index.js';
import { writeCityComposition } from '../simulationCityNationalityRepository.js';
import { saveBirthShares } from './cityBirthShareRepository.js';
import { insertCatalog, setTitularNationality } from './nationalityCatalogRepository.js';

// Scenario -> partija (REQ-SW-641, REQ-SW-642), u transakciji kreiranja: katalog, titularne, pa sastav i shema po gradu.
async function seedStateNationalities(simulationId, setup) {
  const idByKey = await insertCatalog(simulationId, setup.nationalities);
  const states = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0;', [simulationId]);
  const titular = new Map();
  for (const state of states) {
    const nationalityId = idByKey.get(setup.stateNationalities[state.name]);
    if (!nationalityId) throw new Error(`Država "${state.name}" nema titularnu nacionalnost.`);
    await setTitularNationality(state.id, nationalityId);
    titular.set(Number(state.id), nationalityId);
  }
  return { idByKey, titular };
}

function toIdShares(shares, idByKey, titularId) {
  return shares
    ? new Map(Object.entries(shares).map(([key, percent]) => [idByKey.get(key), percent]))
    : new Map([[titularId, 100]]);
}

async function seedCityNationalities(simulationId, setup, { idByKey, titular }) {
  const cities = await all('SELECT id, state_id, name, population FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  // Grad sa spiska koji nije nastao (preko granice gradova po drzavi ili bez slobodne celije) se preskace.
  const configured = new Map(Object.entries(setup.cities ?? {}));
  for (const city of cities) {
    const own = titular.get(Number(city.state_id));
    const entry = configured.get(city.name) ?? {};
    const living = [...toIdShares(entry.nationalities, idByKey, own)];
    const counts = allocateLargestRemainder(Number(city.population), living.map(([, percent]) => percent));
    await writeCityComposition(simulationId, city.id, new Map(living.map(([id], index) => [id, counts[index] ?? 0])));
    await saveBirthShares(simulationId, city.id, toIdShares(entry.birthNationalities, idByKey, own));
  }
}

export { seedCityNationalities, seedStateNationalities };
