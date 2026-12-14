import { all, run } from '../config/database.js';
import { notFoundError, validationError } from '../services/warErrors.js';
import { withTransaction } from './simulationWarWriteHelpers.js';
import { ensureNoNonAggressionConflict } from './simulationPeaceObligationRepository.js';
import { recordWarDeclared } from './diplomacy/diplomacyWarHooks.js';
import { joinDefendingConfederations } from './confederation/confederationDefenseRepository.js';

// Upis rata bez sopstvene transakcije (koristi ga i ustanak, REQ-SW-220).
async function insertSimulationWar(simulationId, payload) {
  const [simulation] = await all(
    `
      SELECT id, current_year, current_month, turn_number
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulation) {
    throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
  }

  const states = await all(
    `
      SELECT id, name, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;
    `,
    [simulationId]
  );
  const stateById = new Map(states.map((state) => [Number(state.id), state]));
  const participantIds = [...payload.sideAParticipantIds, ...payload.sideBParticipantIds];

  if (participantIds.some((stateId) => !stateById.has(stateId))) {
    throw validationError(
      'Jedan ili vise izabranih ucesnika ne pripadaju ovoj simulaciji.',
      'participant_not_in_simulation'
    );
  }

  await ensureNoNonAggressionConflict(simulationId, payload.sideAParticipantIds, payload.sideBParticipantIds, 'Objava rata');

  const warInsert = await run(
    `
      INSERT INTO simulation_wars (
        simulation_id,
        name,
        side_a_name,
        side_b_name,
        status,
        start_turn_number,
        start_year,
        start_month,
        version
      )
      VALUES (?, ?, ?, ?, 'active', ?, ?, ?, 1);
    `,
    [
      simulationId,
      payload.name,
      payload.sideAName,
      payload.sideBName,
      Number(simulation.turn_number),
      Number(simulation.current_year),
      Number(simulation.current_month)
    ]
  );

  for (const [side, stateIds] of [
    ['A', payload.sideAParticipantIds],
    ['B', payload.sideBParticipantIds]
  ]) {
    for (const stateId of stateIds) {
      const state = stateById.get(stateId);
      await run(
        `
          INSERT INTO simulation_war_participants (
            simulation_id,
            war_id,
            state_id,
            state_name_snapshot,
            participant_type,
            side,
            status,
            joined_turn_number,
            joined_year,
            joined_month
          )
          VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?);
        `,
        [
          simulationId,
          warInsert.lastID,
          stateId,
          state.name,
          Number(state.is_confederation) === 1 ? 'confederation' : 'state',
          side,
          Number(simulation.turn_number),
          Number(simulation.current_year),
          Number(simulation.current_month)
        ]
      );
    }
  }

  await recordWarDeclared(simulationId, warInsert.lastID, payload.sideAParticipantIds, payload.sideBParticipantIds);
  // Ustanak ne uvodi konfederaciju u rat: ona ostaje van i posreduje (REQ-SW-801).
  if (payload.joinDefendingConfederations !== false) {
    await joinDefendingConfederations(simulationId, Number(warInsert.lastID), payload.sideAParticipantIds, payload.sideBParticipantIds);
  }
  return Number(warInsert.lastID);
}

async function createSimulationWar(simulationId, payload) {
  return withTransaction(() => insertSimulationWar(simulationId, payload));
}

export { createSimulationWar, insertSimulationWar };
