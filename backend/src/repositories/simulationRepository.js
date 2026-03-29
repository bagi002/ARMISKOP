import { all, run } from '../config/database.js';
import { normalizeSimulationRow, normalizeStateRow } from '../models/simulationModel.js';

async function createSimulation(payload) {
  await run('BEGIN TRANSACTION;');

  try {
    const simulationInsert = await run(
      `
        INSERT INTO simulations (name, start_year)
        VALUES (?, ?);
      `,
      [payload.name, payload.startYear]
    );

    const simulationId = simulationInsert.lastID;

    for (const state of payload.states) {
      await run(
        `
          INSERT INTO simulation_states (simulation_id, name, starting_budget, territories)
          VALUES (?, ?, ?, ?);
        `,
        [simulationId, state.name, state.startingBudgetEur, state.territoryKm2]
      );
    }

    await run('COMMIT;');
    return getSimulationById(simulationId);
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function getSimulationById(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, name, start_year, created_at
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    return null;
  }

  const stateRows = await all(
    `
      SELECT id, simulation_id, name, starting_budget, territories
      FROM simulation_states
      WHERE simulation_id = ?
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  const states = stateRows.map(normalizeStateRow);
  return normalizeSimulationRow(simulationRow, states);
}

async function findSimulationById(simulationId) {
  return getSimulationById(simulationId);
}

async function listSimulations() {
  const simulationRows = await all(
    `
      SELECT
        s.id,
        s.name,
        s.start_year,
        s.created_at,
        COUNT(ss.id) AS state_count
      FROM simulations s
      LEFT JOIN simulation_states ss ON ss.simulation_id = s.id
      GROUP BY s.id
      ORDER BY s.created_at DESC, s.id DESC;
    `
  );

  return simulationRows.map((row) => normalizeSimulationRow(row, []));
}

export { createSimulation, findSimulationById, listSimulations };
