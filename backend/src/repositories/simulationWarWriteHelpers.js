import { run } from '../config/database.js';
import { conflictError, notFoundError } from '../services/warErrors.js';
import { findBattleRow, findSimulationTimeline, findWarRow } from './simulationWarSharedRepository.js';

async function loadActiveWarContext(simulationId, warId, expectedVersion = null) {
  const simulation = await findSimulationTimeline(simulationId);

  if (!simulation) {
    throw notFoundError('Simulacija nije pronađena.', 'simulation_not_found');
  }

  const warRow = await findWarRow(simulationId, warId);

  if (!warRow) {
    throw notFoundError('Rat nije pronađen u ovoj simulaciji.', 'war_not_found');
  }

  if (warRow.status !== 'active') {
    throw conflictError('Završen rat se ne može mijenjati.', 'war_completed');
  }

  if (expectedVersion !== null && Number(warRow.version) !== Number(expectedVersion)) {
    throw conflictError('Rat je u međuvremenu izmijenjen, osvježi prikaz.', 'war_version_conflict');
  }

  return { simulation, warRow };
}

async function loadActiveBattleContext(simulationId, warId, battleId, expectedVersion = null) {
  const { simulation, warRow } = await loadActiveWarContext(simulationId, warId);
  const battleRow = await findBattleRow(simulationId, battleId);

  if (!battleRow || Number(battleRow.war_id) !== Number(warId)) {
    throw notFoundError('Bitka nije pronađena u ovom ratu.', 'battle_not_found');
  }

  if (battleRow.status !== 'active') {
    throw conflictError('Završena bitka se ne može mijenjati.', 'battle_completed');
  }

  if (expectedVersion !== null && Number(battleRow.version) !== Number(expectedVersion)) {
    throw conflictError('Bitka je u međuvremenu izmijenjena, osvježi prikaz.', 'battle_version_conflict');
  }

  return { simulation, warRow, battleRow };
}

async function bumpWarVersion(warId) {
  await run('UPDATE simulation_wars SET version = version + 1 WHERE id = ?;', [warId]);
}

async function bumpBattleVersion(battleId) {
  await run('UPDATE simulation_battles SET version = version + 1 WHERE id = ?;', [battleId]);
}

async function withTransaction(work) {
  await run('BEGIN TRANSACTION;');

  try {
    const result = await work();
    await run('COMMIT;');
    return result;
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { bumpBattleVersion, bumpWarVersion, loadActiveBattleContext, loadActiveWarContext, withTransaction };
