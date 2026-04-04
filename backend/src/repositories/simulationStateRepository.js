import { run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  getStateDeletionSnapshot,
  getStateInSimulation,
  replaceConfederationMembers
} from './simulationStateSharedRepository.js';

async function createSimulationState(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    const isConfederation = payload.type === 'confederation' ? 1 : 0;
    const insertResult = await run(
      `
        INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation)
        VALUES (?, ?, 0, 0, ?);
      `,
      [simulationId, payload.name, isConfederation]
    );

    if (payload.type === 'confederation') {
      await replaceConfederationMembers(simulationId, insertResult.lastID, payload.memberBudgets);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function updateSimulationState(simulationId, stateId, payload) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    const stateRow = await getStateInSimulation(simulationId, stateId);

    if (!stateRow) {
      throw new Error('Drzava nije pronadjena u ovoj simulaciji.');
    }

    await run(
      `
        UPDATE simulation_states
        SET name = ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [payload.name, simulationId, stateId]
    );

    const isConfederation = Boolean(Number(stateRow.is_confederation));

    if (isConfederation) {
      await replaceConfederationMembers(simulationId, stateId, payload.memberBudgets);
    } else if (payload.memberBudgets.length > 0) {
      throw new Error('Obicna drzava ne moze imati clanice konfederacije.');
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

async function deleteSimulationState(simulationId, stateId) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    const stateRow = await getStateDeletionSnapshot(simulationId, stateId);

    if (!stateRow) {
      throw new Error('Drzava nije pronadjena u ovoj simulaciji.');
    }

    const armyCount = Number(stateRow.army_count ?? 0);
    const totalTerritories = Number(stateRow.total_territories ?? 0);

    if (armyCount > 0) {
      throw new Error(`Drzava "${stateRow.name}" ne moze biti obrisana dok ima vojske.`);
    }

    if (totalTerritories > 0) {
      throw new Error(`Drzava "${stateRow.name}" ne moze biti obrisana dok ima teritorije.`);
    }

    await run(
      `
        DELETE FROM simulation_states
        WHERE simulation_id = ? AND id = ?;
      `,
      [simulationId, stateId]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createSimulationState, deleteSimulationState, updateSimulationState };
