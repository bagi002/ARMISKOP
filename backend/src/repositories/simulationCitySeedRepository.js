import { all, run } from '../config/database.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';
import { applyBattleProgress, countCellsByOwner, listCellsOfOwner, placeCities, resolveCityCells } from '../../../shared/map/index.js';
import { buildCityPlan, buildNameKeySet } from '../../../shared/economy/index.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { listActiveMapBattleRows, mapBattleRow } from './simulationMapReadRepository.js';
import { insertCity } from './simulationCityRepository.js';
import { reconcileCityNationalities } from './simulationCityNationalityRepository.js';
import { ensureStateCapitals, rememberDisplacedCapital } from './simulationStateCapitalRepository.js';
import { withTransaction } from './simulationWarWriteHelpers.js';
import { syncTechnologyOwnership } from './science/technologyOwnershipRepository.js';

async function markStatesSeeded(stateIds) {
  for (const stateId of stateIds) {
    await run('UPDATE simulation_states SET cities_seeded = 1 WHERE id = ?;', [stateId]);
  }
}

// stateEntries: [{ stateId, stateName, km2, names, cells?, weights? }]; polozaji iz zvanicnih granica mape,
// a cells[i] je rucno izabrana celija grada i (koristi se samo ako je vazeca); weights[i] istorijska velicina grada.
async function seedStateCities(simulationId, map, stateEntries) {
  if (!map || stateEntries.length === 0) return;
  const cellCounts = countCellsByOwner(map.officials);
  const existing = await all('SELECT name FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  const usedKeys = buildNameKeySet([...existing.map((row) => row.name), ...stateEntries.flatMap((entry) => entry.names ?? [])]);
  const plans = new Map();
  stateEntries.forEach((entry) => {
    const plan = buildCityPlan({
      km2: entry.km2,
      cellCount: cellCounts.get(entry.stateId) ?? 0,
      stateName: entry.stateName,
      names: entry.names ?? [],
      usedKeys,
      weights: entry.weights ?? []
    });
    if (plan.length > 0) plans.set(entry.stateId, plan);
  });

  const placements = placeCities({
    cols: map.cols,
    rows: map.rows,
    cells: map.landCells,
    owners: map.officials,
    counts: new Map([...plans].map(([stateId, plan]) => [stateId, plan.length]))
  });

  const cellOverrides = new Map(stateEntries.map((entry) => [entry.stateId, entry.cells ?? []]));
  for (const [stateId, plan] of plans) {
    const cells = resolveCityCells(
      placements.get(stateId) ?? [],
      cellOverrides.get(stateId),
      listCellsOfOwner(map.landCells, map.officials, stateId)
    );
    for (const [index, city] of plan.entries()) {
      if (cells[index] === undefined) break;
      await insertCity(simulationId, stateId, { ...city, cell: cells[index] });
    }
  }
  await markStatesSeeded([...plans.keys()]);
}

// Grad pripada drzavi koja stvarno drzi njegovu celiju: holders mape plus napredak fronta aktivnih bitaka
// (isti prikaz kao na mapi). Tokom rata napadac preuzima grad kao okupiran (REQ-SW-130), a povlacenjem
// fronta ili povratkom celije grad se vraca braniocu. Promena vlasnika skida status glavnog grada.
async function reassignCitiesToControllingStates(simulationId, map) {
  const battles = (await listActiveMapBattleRows(simulationId)).map(mapBattleRow);
  const holders = applyBattleProgress(map, battles);
  const holderByCell = new Map(map.landCells.map((cell, index) => [Number(cell), holders[index]]));
  const cities = await all('SELECT id, state_id, map_cell, is_capital FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);

  for (const city of cities) {
    const holder = holderByCell.get(Number(city.map_cell));
    if (holder === undefined || holder === null || Number(holder) === Number(city.state_id)) continue;
    if (city.is_capital) await rememberDisplacedCapital(city.state_id, city.id);
    await run('UPDATE simulation_cities SET state_id = ?, is_capital = 0 WHERE id = ?;', [holder, city.id]);
  }
}

async function seedMissingStateCities(simulationId, map) {
  const rows = await all(
    `
      SELECT s.id, s.name, s.territories,
        (SELECT COUNT(*) FROM simulation_cities c WHERE c.state_id = s.id) AS city_count
      FROM simulation_states s
      WHERE s.simulation_id = ? AND s.is_confederation = 0 AND s.is_un_entity = 0 AND s.cities_seeded = 0 AND s.absorbed_into_state_id IS NULL
      ORDER BY s.id ASC;
    `,
    [simulationId]
  );
  const withCities = rows.filter((row) => Number(row.city_count) > 0).map((row) => Number(row.id));
  await markStatesSeeded(withCities);

  const officialStateIds = new Set(map.officials.map(Number));
  const missing = rows
    .filter((row) => Number(row.city_count) === 0 && officialStateIds.has(Number(row.id)))
    .map((row) => ({ stateId: Number(row.id), stateName: row.name, km2: Number(row.territories), names: [] }));
  await seedStateCities(simulationId, map, missing);
}

// Idempotentno; poziva se unutar transakcije pozivaoca.
async function syncSimulationCities(simulationId) {
  const map = await findSimulationMap(simulationId);
  if (!map) return;
  await reassignCitiesToControllingStates(simulationId, map);
  await ensureStateCapitals(simulationId, map);
  await seedMissingStateCities(simulationId, map);
  await reconcileCityNationalities(simulationId, map);
  await syncTechnologyOwnership(simulationId, map);
}

// U potezu se uskladjivanje koje nije nista upisalo ne ponavlja dok se ne promijeni neka od tabela koje cita (REQ-SW-792).
async function syncSimulationCitiesInTransaction(simulationId) {
  await withTransaction(() => cachedTurnLoad(`citySync:${simulationId}`, () => syncSimulationCities(simulationId)));
}

export { seedStateCities, syncSimulationCities, syncSimulationCitiesInTransaction };
