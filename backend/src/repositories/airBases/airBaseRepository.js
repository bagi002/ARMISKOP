import { all, run } from '../../config/database.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { AIR_BASE_CONSTRUCTION_COST, AIR_BASE_UPKEEP_PER_TURN, cellDistanceKm } from '../../../../shared/movement/index.js';
import { budgetShortageMessage, hasBudgetFor } from '../simulationStateBudgetPotRepository.js';
import { recordStateExpense } from '../simulationStateExpenseRepository.js';
import { listMovementCities, loadMovementMap } from '../movement/unitPositionRepository.js';
import { findSimulationTurnNumber } from '../simulationArmyReserveRepository.js';

// Vazduhoplovne baze (REQ-SW-357): grade se na svojoj celiji van grada iz vojne kase, odrzavaju se
// svakog poteza, a baza na okupiranoj celiji prelazi okupatoru (vlasnik = drzava koja drzi celiju).
function baseError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeAirBaseRow(row) {
  return { id: Number(row.id), stateId: Number(row.state_id), cell: Number(row.map_cell), name: row.name, builtTurnNumber: Number(row.built_turn_number) };
}

async function listAirBases(simulationId) {
  const rows = await all('SELECT * FROM simulation_air_bases WHERE simulation_id = ? ORDER BY id ASC;', [simulationId]);
  return rows.map(normalizeAirBaseRow);
}

async function syncAirBaseOwners(simulationId, holderByCell) {
  for (const base of await listAirBases(simulationId)) {
    const holder = holderByCell.get(base.cell);
    if (holder !== undefined && holder !== null && Number(holder) !== base.stateId) {
      await run('UPDATE simulation_air_bases SET state_id = ? WHERE id = ?;', [Number(holder), base.id]);
    }
  }
}

async function resolveBaseName(simulationId, grid, cell, cities) {
  const nearest = [...cities].sort((left, right) => cellDistanceKm(grid, Number(left.map_cell), cell) - cellDistanceKm(grid, Number(right.map_cell), cell))[0];
  const base = nearest ? `Baza ${nearest.name}` : 'Vazduhoplovna baza';
  const [{ count }] = await all('SELECT COUNT(*) AS count FROM simulation_air_bases WHERE simulation_id = ? AND name LIKE ?;', [simulationId, `${base}%`]);
  return Number(count) > 0 ? `${base} ${Number(count) + 1}` : base;
}

async function insertAirBase(simulationId, stateId, cell) {
  const context = await loadMovementMap(simulationId);
  if (!context) throw baseError('Simulacija nema mapu.');
  if (Number(context.holderByCell.get(cell)) !== Number(stateId)) throw baseError('Baza se gradi samo na celiji koju drzava drzi.');
  const cities = await listMovementCities(simulationId);
  if (cities.some((city) => Number(city.map_cell) === cell)) throw baseError('Svaki grad je vec baza; izaberi celiju van grada.');
  const [existing] = await all('SELECT id FROM simulation_air_bases WHERE simulation_id = ? AND map_cell = ?;', [simulationId, cell]);
  if (existing) throw baseError('Na ovoj celiji vec postoji vazduhoplovna baza.', 409);
  if (!(await hasBudgetFor(stateId, STATE_EXPENSE.AIR_BASE_CONSTRUCTION, AIR_BASE_CONSTRUCTION_COST))) {
    throw baseError(`Izgradnja kosta ${AIR_BASE_CONSTRUCTION_COST.toLocaleString('sr-RS')} EUR. ${budgetShortageMessage(STATE_EXPENSE.AIR_BASE_CONSTRUCTION)}`, 409);
  }
  const updated = await run(
    'UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;',
    [AIR_BASE_CONSTRUCTION_COST, simulationId, stateId, AIR_BASE_CONSTRUCTION_COST]
  );
  if (Number(updated.changes ?? 0) !== 1) throw baseError('Drzava nema dovoljno budzeta za izgradnju baze.', 409);
  await recordStateExpense(stateId, STATE_EXPENSE.AIR_BASE_CONSTRUCTION, AIR_BASE_CONSTRUCTION_COST);
  const name = await resolveBaseName(simulationId, context.grid, cell, cities);
  const result = await run(
    'INSERT INTO simulation_air_bases (simulation_id, state_id, map_cell, name, built_turn_number) VALUES (?, ?, ?, ?, ?);',
    [simulationId, stateId, cell, name, await findSimulationTurnNumber(simulationId)]
  );
  return Number(result.lastID);
}

async function buildAirBase(simulationId, stateId, cell) {
  await run('BEGIN TRANSACTION;');
  try {
    const id = await insertAirBase(simulationId, Number(stateId), Number(cell));
    await run('COMMIT;');
    return (await listAirBases(simulationId)).find((base) => base.id === id);
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

// Odrzavanje se placa pri obracunu poteza (budzet moze otici u minus).
async function chargeAirBaseUpkeep(simulationId) {
  const rows = await all('SELECT state_id, COUNT(*) AS count FROM simulation_air_bases WHERE simulation_id = ? GROUP BY state_id;', [simulationId]);
  for (const row of rows) {
    const amount = Number(row.count) * AIR_BASE_UPKEEP_PER_TURN;
    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [amount, row.state_id]);
    await recordStateExpense(Number(row.state_id), STATE_EXPENSE.AIR_BASE_UPKEEP, amount);
  }
}

export { buildAirBase, chargeAirBaseUpkeep, listAirBases, syncAirBaseOwners };
