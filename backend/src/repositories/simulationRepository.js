import { all, run } from '../config/database.js';
import { normalizeArmyRow } from '../models/armyModel.js';
import { normalizeMarketWeaponRow } from '../models/marketWeaponModel.js';
import { enrichStatesWithArmyStats, enrichStatesWithConfederations, normalizeSimulationRow, normalizeStateRow } from '../models/simulationModel.js';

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
  const statesWithConfederations = enrichStatesWithConfederations(normalizedStates, membershipRows);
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
  const armyRows = await all(
    `
      SELECT
        sa.id,
        sa.simulation_id,
        sa.state_id,
        sa.name,
        sa.points,
        sa.armored_vehicle_count,
        sa.artillery_count,
        sa.tank_count,
        sa.pvo_count,
        sa.helicopter_count,
        sa.airplane_count,
        sa.created_at,
        owner_state.name AS state_name
      FROM simulation_armies sa
      INNER JOIN simulation_states owner_state
        ON owner_state.id = sa.state_id
      WHERE sa.simulation_id = ?
      ORDER BY sa.id ASC;
    `,
    [simulationId]
  );
  const armies = armyRows.map(normalizeArmyRow);
  const states = enrichStatesWithArmyStats(statesWithConfederations, armies);

  return normalizeSimulationRow(simulationRow, states, marketWeapons, armies);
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
        (
          SELECT COUNT(*)
          FROM simulation_states ss
          WHERE ss.simulation_id = s.id
        ) AS state_count,
        (
          SELECT COUNT(*)
          FROM simulation_armies sa
          WHERE sa.simulation_id = s.id
        ) AS army_count
      FROM simulations s
      ORDER BY s.created_at DESC, s.id DESC;
    `
  );

  return simulationRows.map((row) => normalizeSimulationRow(row, [], [], []));
}

export { createSimulation, findSimulationById, listSimulations };
