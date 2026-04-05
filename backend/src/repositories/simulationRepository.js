import { all, run } from '../config/database.js';
import { normalizeArmyRow } from '../models/armyModel.js';
import { normalizeMarketWeaponRow } from '../models/marketWeaponModel.js';
import { normalizeStateBudgetTransferRow } from '../models/stateBudgetTransferModel.js';
import { listSimulationStateBudgetTransferRows } from './simulationStateBudgetTransferReadRepository.js';
import {
  enrichStatesWithArmyStats,
  enrichStatesWithConfederations,
  normalizeSimulationRow,
  normalizeStateRow
} from '../models/simulationModel.js';

async function createSimulation(payload) {
  await run('BEGIN TRANSACTION;');

  try {
    const simulationInsert = await run(
      `
        INSERT INTO simulations (name, start_year, current_year, current_month)
        VALUES (?, ?, ?, 1);
      `,
      [payload.name, payload.startYear, payload.startYear]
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
      SELECT id, name, start_year, current_year, current_month, created_at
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

  const stateBudgetTransferRows = await listSimulationStateBudgetTransferRows(simulationId);

  const normalizedStates = stateRows.map(normalizeStateRow);
  const stateBudgetTransfers = stateBudgetTransferRows.map(normalizeStateBudgetTransferRow);
  const activeMarketWeaponRows = await all(
    `
      SELECT
        id,
        simulation_id,
        name,
        category,
        attack,
        defense,
        health,
        price,
        sold_copies,
        listed_at,
        listed_year,
        listed_month,
        is_withdrawn,
        withdrawn_year,
        withdrawn_month,
        withdrawal_reason
      FROM simulation_market_weapons
      WHERE simulation_id = ? AND is_withdrawn = 0
      ORDER BY listed_year DESC, listed_month DESC, id DESC;
    `,
    [simulationId]
  );
  const withdrawnMarketWeaponRows = await all(
    `
      SELECT
        id,
        simulation_id,
        name,
        category,
        attack,
        defense,
        health,
        price,
        sold_copies,
        listed_at,
        listed_year,
        listed_month,
        is_withdrawn,
        withdrawn_year,
        withdrawn_month,
        withdrawal_reason
      FROM simulation_market_weapons
      WHERE simulation_id = ? AND is_withdrawn = 1
      ORDER BY withdrawn_year DESC, withdrawn_month DESC, id DESC;
    `,
    [simulationId]
  );
  const marketWeapons = activeMarketWeaponRows.map(normalizeMarketWeaponRow);
  const withdrawnMarketWeapons = withdrawnMarketWeaponRows.map(normalizeMarketWeaponRow);
  const armyRows = await all(
    `
      SELECT
        sa.id,
        sa.simulation_id,
        sa.state_id,
        sa.name,
        COALESCE(aws.points, 0) AS points,
        COALESCE(aws.armored_vehicle_count, 0) AS armored_vehicle_count,
        COALESCE(aws.artillery_count, 0) AS artillery_count,
        COALESCE(aws.tank_count, 0) AS tank_count,
        COALESCE(aws.pvo_count, 0) AS pvo_count,
        COALESCE(aws.helicopter_count, 0) AS helicopter_count,
        COALESCE(aws.airplane_count, 0) AS airplane_count,
        sa.created_at,
        owner_state.name AS state_name
      FROM simulation_armies sa
      INNER JOIN simulation_states owner_state
        ON owner_state.id = sa.state_id
      LEFT JOIN (
        SELECT
          simulation_id,
          army_id,
          SUM(((attack + defense + health) / 3.0) * quantity) AS points,
          SUM(CASE WHEN category = 'armored_vehicles' THEN quantity ELSE 0 END) AS armored_vehicle_count,
          SUM(CASE WHEN category = 'artillery' THEN quantity ELSE 0 END) AS artillery_count,
          SUM(CASE WHEN category = 'tanks' THEN quantity ELSE 0 END) AS tank_count,
          SUM(CASE WHEN category = 'pvo' THEN quantity ELSE 0 END) AS pvo_count,
          SUM(CASE WHEN category = 'helicopters' THEN quantity ELSE 0 END) AS helicopter_count,
          SUM(CASE WHEN category = 'aircraft' THEN quantity ELSE 0 END) AS airplane_count
        FROM simulation_army_weapon_stacks
        GROUP BY simulation_id, army_id
      ) aws
        ON aws.simulation_id = sa.simulation_id
        AND aws.army_id = sa.id
      WHERE sa.simulation_id = ?
      ORDER BY sa.id ASC;
    `,
    [simulationId]
  );
  const armies = armyRows.map(normalizeArmyRow);
  const statesWithArmyStats = enrichStatesWithArmyStats(normalizedStates, armies);
  const states = enrichStatesWithConfederations(statesWithArmyStats, membershipRows);

  return normalizeSimulationRow(simulationRow, states, marketWeapons, armies, stateBudgetTransfers, withdrawnMarketWeapons);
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
