import { all, run } from '../config/database.js';
import { mapCityRow, mapFactoryRow } from '../models/simulationCityModel.js';
import { attachFactoryEngineers } from '../models/simulationEngineerModel.js';
import { listFactoryEngineerRowsByCity, listFactoryEngineerRowsBySimulation } from './simulationEngineerRepository.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { resolveFactoryLevel } from '../../../shared/economy/index.js';
import { hasBudgetFor } from './simulationStateBudgetPotRepository.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';
import { attachFactoryTechnology } from './science/technologyRepository.js';

const CITY_SELECT = `
  SELECT c.*, s.name AS state_name, s.color AS state_color
  FROM simulation_cities c
  INNER JOIN simulation_states s ON s.id = c.state_id
`;

async function listSimulationCities(simulationId) {
  const rows = await all(`${CITY_SELECT} WHERE c.simulation_id = ? ORDER BY c.state_id ASC, c.is_capital DESC, c.id ASC;`, [
    simulationId
  ]);
  return rows.map(mapCityRow);
}

async function findSimulationCity(simulationId, cityId) {
  const [row] = await all(`${CITY_SELECT} WHERE c.simulation_id = ? AND c.id = ?;`, [simulationId, cityId]);
  return row ? mapCityRow(row) : null;
}

// Fabrike uvek dolaze sa svojim inzenjerima i efektima vestina (prihod, pad XP-a, cena ulaganja).
function listSimulationFactories(simulationId) {
  return cachedTurnLoad(`simulationFactories:${simulationId}`, () => readSimulationFactories(simulationId));
}

async function readSimulationFactories(simulationId) {
  const rows = await all('SELECT * FROM simulation_factories WHERE simulation_id = ? ORDER BY city_id ASC, id ASC;', [
    simulationId
  ]);
  const factories = await attachFactoryTechnology(rows.map(mapFactoryRow), 'simulation', simulationId);
  return attachFactoryEngineers(factories, await listFactoryEngineerRowsBySimulation(simulationId));
}

async function listCityFactories(cityId) {
  const rows = await all('SELECT * FROM simulation_factories WHERE city_id = ? ORDER BY id ASC;', [cityId]);
  const factories = await attachFactoryTechnology(rows.map(mapFactoryRow), 'city', cityId);
  return attachFactoryEngineers(factories, await listFactoryEngineerRowsByCity(cityId));
}

async function findCityFactory(cityId, factoryId) {
  return (await listCityFactories(cityId)).find((factory) => factory.id === factoryId) ?? null;
}

async function listSimulationCityNames(simulationId, exceptCityId = null) {
  const rows = await all('SELECT id, name FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  return rows.filter((row) => Number(row.id) !== exceptCityId).map((row) => row.name);
}

async function listSimulationFactoryNames(simulationId, exceptFactoryId = null) {
  const rows = await all('SELECT id, name FROM simulation_factories WHERE simulation_id = ?;', [simulationId]);
  return rows.filter((row) => Number(row.id) !== exceptFactoryId).map((row) => row.name);
}

async function updateFactoryName(factoryId, name) {
  await run('UPDATE simulation_factories SET name = ? WHERE id = ?;', [name, factoryId]);
}

async function insertCity(simulationId, stateId, city) {
  const result = await run(
    `
      INSERT INTO simulation_cities (simulation_id, state_id, name, map_cell, is_capital, population, infrastructure)
      VALUES (?, ?, ?, ?, ?, ?, ?);
    `,
    [simulationId, stateId, city.name, city.cell, city.isCapital ? 1 : 0, city.population, city.infrastructure]
  );
  return Number(result.lastID);
}

async function updateCityName(cityId, name) {
  await run('UPDATE simulation_cities SET name = ? WHERE id = ?;', [name, cityId]);
}

// Drzava ima tacno jedan glavni grad: izabrani grad dobija oznaku, ostali gradovi drzave je gube.
async function setStateCapitalCity(stateId, cityId) {
  await run('UPDATE simulation_cities SET is_capital = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE state_id = ?;', [
    cityId,
    stateId
  ]);
  await run('UPDATE simulation_states SET preferred_capital_city_id = ? WHERE id = ?;', [cityId, stateId]);
}

async function updateCityInfrastructure(cityId, infrastructure) {
  await run('UPDATE simulation_cities SET infrastructure = ? WHERE id = ?;', [infrastructure, cityId]);
}

async function insertFactory(simulationId, cityId, { name, turnNumber }) {
  const result = await run(
    'INSERT INTO simulation_factories (simulation_id, city_id, name, level, xp, built_turn) VALUES (?, ?, ?, 1, 0, ?);',
    [simulationId, cityId, name, turnNumber]
  );
  return Number(result.lastID);
}

async function updateFactoryXp(factoryId, xp, lastWorkers = null) {
  const params = [xp, resolveFactoryLevel(xp)];
  const workersSql = lastWorkers === null ? '' : ', last_workers = ?';
  if (lastWorkers !== null) params.push(lastWorkers);
  await run(`UPDATE simulation_factories SET xp = ?, level = ?${workersSql} WHERE id = ?;`, [...params, factoryId]);
}

async function findStateBudget(stateId) {
  const [row] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  return row ? Number(row.starting_budget) : null;
}

// Uslovno umanjenje: vraca false ako drzava nema dovoljno budzeta; uspesno placanje ide u knjigu rashoda.
async function debitStateBudget(stateId, amount, expenseCategory) {
  if (!(await hasBudgetFor(stateId, expenseCategory, amount))) return false;
  const result = await run(
    'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ? AND starting_budget >= ?;',
    [amount, stateId, amount]
  );
  if (Number(result.changes ?? 0) !== 1) return false;
  await recordStateExpense(stateId, expenseCategory, amount);
  return true;
}

async function findSimulationTurnNumber(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

export {
  debitStateBudget,
  findCityFactory,
  findSimulationCity,
  findSimulationTurnNumber,
  findStateBudget,
  insertCity,
  insertFactory,
  listCityFactories,
  listSimulationCities,
  listSimulationCityNames,
  listSimulationFactories,
  listSimulationFactoryNames,
  setStateCapitalCity,
  updateCityInfrastructure,
  updateCityName,
  updateFactoryName,
  updateFactoryXp
};
