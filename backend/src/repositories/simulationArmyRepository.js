import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';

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
        VALUES (?, ?, NULL, 'unit', 'Rezerva', 1, 0, 0, 0, 0, 0, 0, 0);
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
  return findSimulationArmyStructureById(simulationId, armyId);
}

export { createSimulationArmy, findSimulationArmyById };
