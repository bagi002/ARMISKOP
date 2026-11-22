import { ensureArmyAllowedByConfederation } from './confederation/confederationRulesGuard.js';
import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { isNameTaken } from '../../../shared/naming/index.js';
import { demobilizeGroupPersonnel } from './simulationArmyGroupStaffingRepository.js';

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
      WHERE simulation_id = ? AND id = ? AND absorbed_into_state_id IS NULL;
    `,
    [simulationId, stateId]
  );

  return stateRow ?? null;
}

async function getArmyDeletionSnapshot(simulationId, armyId) {
  const [armyRow] = await all(
    `
      SELECT
        sa.id,
        sa.name,
        EXISTS (
          SELECT 1
          FROM simulation_army_weapon_stacks saws
          WHERE saws.simulation_id = sa.simulation_id
            AND saws.army_id = sa.id
        ) AS has_weapons
      FROM simulation_armies sa
      WHERE sa.simulation_id = ? AND sa.id = ?;
    `,
    [simulationId, armyId]
  );

  return armyRow ?? null;
}

async function createSimulationArmy(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  const stateRow = await getStateInSimulation(simulationId, payload.stateId);

  if (!stateRow) {
    throw new Error('Drzava nije pronadjena u ovoj simulaciji.');
  }
  // Pravila konfederacije: republika bez prava na vojsku ili preko limita ne dobija novu vojsku (REQ-SW-611).
  await ensureArmyAllowedByConfederation(simulationId, Number(payload.stateId));

  await run('BEGIN TRANSACTION;');

  try {
    const armyNames = await all('SELECT name FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
    if (isNameTaken(payload.name, armyNames.map((row) => row.name))) {
      throw new Error(`Vojska sa nazivom "${payload.name}" vec postoji u simulaciji.`);
    }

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

async function deleteSimulationArmy(simulationId, armyId) {
  await ensureSimulationExists(simulationId);
  await run('BEGIN TRANSACTION;');

  try {
    const armyRow = await getArmyDeletionSnapshot(simulationId, armyId);

    if (!armyRow) {
      throw new Error('Vojska nije pronadjena u ovoj simulaciji.');
    }

    if (Boolean(Number(armyRow.has_weapons))) {
      throw new Error(`Vojska "${armyRow.name}" ne moze biti obrisana dok ima naoruzanje.`);
    }

    const staffedGroups = await all(
      'SELECT id, personnel FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND personnel > 0;',
      [simulationId, armyId]
    );
    await demobilizeGroupPersonnel(simulationId, armyId, staffedGroups);

    const deleteResult = await run(
      `
        DELETE FROM simulation_armies
        WHERE simulation_id = ?
          AND id = ?
          AND NOT EXISTS (
            SELECT 1
            FROM simulation_army_weapon_stacks saws
            WHERE saws.simulation_id = simulation_armies.simulation_id
              AND saws.army_id = simulation_armies.id
          );
      `,
      [simulationId, armyId]
    );

    if (deleteResult.changes !== 1) {
      throw new Error(`Vojska "${armyRow.name}" ne moze biti obrisana dok ima naoruzanje.`);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createSimulationArmy, deleteSimulationArmy, findSimulationArmyById };
