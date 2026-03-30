import { all, run } from '../config/database.js';
import { normalizeMarketWeaponRow } from '../models/marketWeaponModel.js';
import { enrichStatesWithConfederations, normalizeSimulationRow, normalizeStateRow } from '../models/simulationModel.js';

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
          INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation)
          VALUES (?, ?, ?, ?, 0);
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
      SELECT id, simulation_id, name, starting_budget, territories, is_confederation
      FROM simulation_states
      WHERE simulation_id = ?
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  const membershipRows = await all(
    `
      SELECT
        scm.confederation_state_id,
        scm.member_state_id,
        scm.contribution_percent,
        member_state.name AS member_name
      FROM simulation_confederation_members scm
      INNER JOIN simulation_states AS member_state
        ON member_state.id = scm.member_state_id
      WHERE scm.simulation_id = ?
      ORDER BY scm.confederation_state_id ASC, member_state.name ASC;
    `,
    [simulationId]
  );

  const normalizedStates = stateRows.map(normalizeStateRow);
  const states = enrichStatesWithConfederations(normalizedStates, membershipRows);
  const marketWeaponRows = await all(
    `
      SELECT id, simulation_id, name, category, attack, defense, health, price, sold_copies, listed_at
      FROM simulation_market_weapons
      WHERE simulation_id = ?
      ORDER BY datetime(listed_at) DESC, id DESC;
    `,
    [simulationId]
  );
  const marketWeapons = marketWeaponRows.map(normalizeMarketWeaponRow);

  return normalizeSimulationRow(simulationRow, states, marketWeapons);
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

  return simulationRows.map((row) => normalizeSimulationRow(row, [], []));
}

export { createSimulation, findSimulationById, listSimulations };
