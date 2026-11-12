import { all, run } from '../config/database.js';
import { isCityOccupied } from '../models/simulationCityOccupationModel.js';
import { conflictError } from '../services/warErrors.js';
import { findSimulationMap } from './simulationMapRepository.js';

function pickLargestCity(cities) {
  return [...cities].sort((left, right) => right.population - left.population || left.id - right.id)[0] ?? null;
}

async function setCapital(stateId, cityId) {
  await run('UPDATE simulation_cities SET is_capital = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE state_id = ?;', [cityId, stateId]);
}

// Glavni grad drzave je njen najveci neokupirani grad kada ga nema (npr. napadac je zauzeo prethodni
// glavni grad, koji je pri prelasku izgubio status). Okupirani grad je glavni samo dok drzava nema
// nijedan neokupiran grad (npr. grad oslobodjen ustankom, REQ-SW-219).
async function ensureStateCapitals(simulationId, map) {
  const rows = await all(
    'SELECT id, state_id, map_cell, is_capital, population FROM simulation_cities WHERE simulation_id = ?;',
    [simulationId]
  );
  const citiesByState = new Map();
  rows.forEach((row) => {
    const city = {
      id: Number(row.id),
      stateId: Number(row.state_id),
      cell: Number(row.map_cell),
      isCapital: Number(row.is_capital) === 1,
      population: Number(row.population)
    };
    if (!citiesByState.has(city.stateId)) citiesByState.set(city.stateId, []);
    citiesByState.get(city.stateId).push(city);
  });

  const relocations = [];
  for (const [stateId, cities] of citiesByState) {
    const capital = cities.find((city) => city.isCapital) ?? null;
    const free = cities.filter((city) => !isCityOccupied(map, city));
    const pool = free.length > 0 ? free : cities;
    if (capital && pool.includes(capital)) continue;
    const next = pickLargestCity(pool);
    if (!next) continue;
    await setCapital(stateId, next.id);
    relocations.push({ stateId, fromCityId: capital?.id ?? null, toCityId: next.id });
  }
  return relocations;
}

async function ensureCityCanBeCapital(simulationId, city) {
  if (isCityOccupied(await findSimulationMap(simulationId), city)) {
    throw conflictError(`${city.name} je okupiran grad i ne moze biti glavni grad dok se ne potpise mir.`, 'city_occupied');
  }
}

export { ensureCityCanBeCapital, ensureStateCapitals };
