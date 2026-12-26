import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-economy-test-')), 'economy.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationRecord } = await import('./nationalityTestFactory.js');
const { syncStatePots } = await import('../../src/repositories/simulationStateBudgetPotRepository.js');

await initializeDatabase();

const TEST_STATES = [
  { name: 'Sever', type: 'standard', startingBudgetEur: 500000, territoryKm2: 40000 },
  { name: 'Jug', type: 'standard', startingBudgetEur: 1000, territoryKm2: 9000 }
];

async function createEconomySimulation(cityNames = {}, extraMap = {}) {
  const simulation = await createSimulationRecord({
    name: 'Ekonomija test',
    startYear: 2030,
    states: TEST_STATES,
    map: { seed: 'grad-test', anchors: {}, cityNames, ...extraMap }
  });
  return Number(simulation.id);
}

async function stateIdByName(simulationId, name) {
  const [row] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND name = ?;', [simulationId, name]);
  return Number(row.id);
}

// Budzet drzave postavljen u testu; kase (REQ-SW-307) se uskladjuju kao posle promjene mimo knjiga.
async function setStateBudget(stateIds, amount) {
  for (const stateId of [stateIds].flat()) {
    await run('UPDATE simulation_states SET starting_budget = ? WHERE id = ?;', [amount, stateId]);
    await syncStatePots(stateId);
  }
}

async function createUprisingPatron(simulationId, movementId, hostId) {
  const { lastID } = await run(
    `INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation)
     VALUES (?, 'Matična', 0, 0, 1);`, [simulationId]
  );
  await run(
    `INSERT INTO simulation_kin_movements (simulation_id, movement_state_id, sponsor_state_id, host_state_id, created_turn)
     VALUES (?, ?, ?, ?, 0);`, [simulationId, movementId, lastID, hostId]
  );
  return Number(lastID);
}

export { all, createEconomySimulation, createUprisingPatron, run, setStateBudget, stateIdByName };
