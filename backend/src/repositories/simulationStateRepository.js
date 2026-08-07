import { run } from '../config/database.js';
import {
  ensureStateCanBecomeConfederation,
  insertGeneratedConfederationMemberStates
} from './simulationConfederationMemberRepository.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  getStateDeletionSnapshot,
  getStateInSimulation,
  replaceConfederationMembers
} from './simulationStateSharedRepository.js';

function resolveStateType(stateRow) {
  return Boolean(Number(stateRow.is_confederation)) ? 'confederation' : 'standard';
}

function validateTerritorySplit(stateRow, conversionMembers) {
  const sourceTerritory = Number(stateRow.territories ?? 0);
  const memberTerritoryTotal = conversionMembers.reduce((total, member) => total + member.territoryKm2, 0);

  if (memberTerritoryTotal !== sourceTerritory) {
    throw new Error(
      `Zbir teritorija clanica (${memberTerritoryTotal} km^2) mora biti jednak teritoriji drzave "${stateRow.name}" (${sourceTerritory} km^2).`
    );
  }
}

async function convertStateToConfederation(simulationId, stateRow, payload) {
  if (payload.conversionMembers.length === 0) {
    throw new Error('Za pretvaranje drzave u konfederaciju mora biti uneta najmanje jedna nova clanica.');
  }

  await ensureStateCanBecomeConfederation(simulationId, stateRow.id);
  validateTerritorySplit(stateRow, payload.conversionMembers);

  await run(
    `
      UPDATE simulation_states
      SET name = ?, is_confederation = 1, territories = 0
      WHERE simulation_id = ? AND id = ?;
    `,
    [payload.name, simulationId, stateRow.id]
  );

  await insertGeneratedConfederationMemberStates(simulationId, stateRow.id, payload.conversionMembers);
}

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

    const currentType = resolveStateType(stateRow);
    const requestedType = payload.type ?? currentType;

    if (currentType === 'confederation' && requestedType === 'standard') {
      throw new Error('Konfederacija ne moze biti vracena u obicnu drzavu.');
    }

    if (currentType === 'standard' && requestedType === 'confederation') {
      await convertStateToConfederation(simulationId, stateRow, payload);
    } else {
      if (payload.conversionMembers.length > 0) {
        throw new Error('Nove clanice se mogu kreirati samo pri pretvaranju obicne drzave u konfederaciju.');
      }

      await run(
        `
          UPDATE simulation_states
          SET name = ?
          WHERE simulation_id = ? AND id = ?;
        `,
        [payload.name, simulationId, stateId]
      );
    }

    if (currentType === 'confederation') {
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
