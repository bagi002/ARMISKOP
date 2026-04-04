import { all, run } from '../config/database.js';
import { normalizeArmyDetails } from '../models/armyModel.js';
import { findSimulationById } from './simulationRepository.js';

async function ensureSimulationExists(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }
}

async function getStateInSimulation(simulationId, stateId) {
  const [stateRow] = await all(
    `
      SELECT id, name
      FROM simulation_states
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, stateId]
  );

  return stateRow ?? null;
}

async function createSimulationArmy(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const stateRow = await getStateInSimulation(simulationId, payload.stateId);

  if (!stateRow) {
    throw new Error('Drzava nije pronadjena u ovoj simulaciji.');
  }

  await run('BEGIN TRANSACTION;');

  try {
    const insertArmyResult = await run(
      `
        INSERT INTO simulation_armies (
          simulation_id,
          state_id,
          name,
          points,
          armored_vehicle_count,
          artillery_count,
          tank_count,
          pvo_count,
          helicopter_count,
          airplane_count
        )
        VALUES (?, ?, ?, 0, 0, 0, 0, 0, 0, 0);
      `,
      [simulationId, payload.stateId, payload.name]
    );

    await run(
      `
        INSERT INTO simulation_army_groups (
          simulation_id,
          army_id,
          parent_group_id,
          group_type,
          name,
          is_default,
          points,
          armored_vehicle_count,
          artillery_count,
          tank_count,
          pvo_count,
          helicopter_count,
          airplane_count
        )
        VALUES (?, ?, NULL, 'holding', 'Rezerva', 1, 0, 0, 0, 0, 0, 0, 0);
      `,
      [simulationId, insertArmyResult.lastID]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function findSimulationArmyById(simulationId, armyId) {
  await ensureSimulationExists(simulationId);

  const [armyRow] = await all(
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
      WHERE sa.simulation_id = ? AND sa.id = ?;
    `,
    [simulationId, armyId]
  );

  if (!armyRow) {
    return null;
  }

  const groupRows = await all(
    `
      SELECT
        id,
        simulation_id,
        army_id,
        parent_group_id,
        group_type,
        name,
        is_default,
        points,
        armored_vehicle_count,
        artillery_count,
        tank_count,
        pvo_count,
        helicopter_count,
        airplane_count,
        created_at
      FROM simulation_army_groups
      WHERE simulation_id = ? AND army_id = ?
      ORDER BY id ASC;
    `,
    [simulationId, armyId]
  );

  return normalizeArmyDetails(armyRow, groupRows);
}

export { createSimulationArmy, findSimulationArmyById };
