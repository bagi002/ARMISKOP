import { all, run } from '../config/database.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { listWarParticipantRows } from './simulationWarSharedRepository.js';
import { ensureNoNonAggressionConflict } from './simulationPeaceObligationRepository.js';
import { ensureNoUnWarEntryBan } from './simulationUnMeasureEnforcementRepository.js';
import { bumpWarVersion, loadActiveWarContext, withTransaction } from './simulationWarWriteHelpers.js';
import { recordWarJoined } from './diplomacy/diplomacyWarHooks.js';
import { closeAllianceCallsOfJoiner } from './diplomacy/treatyOfferRepository.js';
import { ensureIndependenceWarEntryAllowed } from './independenceWar/independenceWarRulesRepository.js';

// Zajednicka tacka svih ulazaka u zapocet rat (GM, premijer, KF, poziv saveznika, rezolucija UN-a), pa se ovdje
// zatvaraju i pozivi na tu stranu; answeredOfferId je poziv koji pozivalac upravo sam zakljucuje (REQ-SW-735).
// Trece drzave ne ulaze u rat za nezavisnost ni ustanak (REQ-SW-905).
async function insertWarParticipant({ simulationId, warId, stateRow, side, simulation, answeredOfferId = null }) {
  await ensureIndependenceWarEntryAllowed(warId, [Number(stateRow.id)]);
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
      warId,
      Number(stateRow.id),
      stateRow.name,
      Number(stateRow.is_confederation) === 1 ? 'confederation' : 'state',
      side,
      simulation.turnNumber,
      simulation.currentYear,
      simulation.currentMonth
    ]
  );
  await closeAllianceCallsOfJoiner(simulationId, {
    warId, stateId: Number(stateRow.id), side, turn: simulation.turnNumber, answeredOfferId
  });
}

async function loadEligibleStateRows(simulationId, stateIds) {
  const placeholders = stateIds.map(() => '?').join(', ');
  const rows = await all(
    `
      SELECT id, name, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL AND id IN (${placeholders});
    `,
    [simulationId, ...stateIds]
  );

  if (rows.length !== stateIds.length) {
    throw validationError('Jedan ili vise izabranih ucesnika ne pripadaju ovoj simulaciji.', 'participant_not_in_simulation');
  }

  return new Map(rows.map((row) => [Number(row.id), row]));
}

async function addWarParticipants(simulationId, warId, payload) {
  return withTransaction(() => joinWarParticipants(simulationId, warId, payload));
}

// Bez sopstvene transakcije: koristi ga i odluka premijera o ulasku u rat (REQ-SW-444).
async function joinWarParticipants(simulationId, warId, payload) {
  const { simulation, warRow } = await loadActiveWarContext(simulationId, warId, payload.expectedVersion);
  const stateRowById = await loadEligibleStateRows(simulationId, payload.participantIds);
  const participantRows = await listWarParticipantRows(warId);
  const activeStateIds = new Set(
    participantRows
      .filter((participant) => participant.status === 'active' && participant.state_id !== null)
      .map((participant) => Number(participant.state_id))
  );

  const opposingStateIds = participantRows
    .filter((participant) => participant.status === 'active' && participant.side !== payload.side)
    .map((participant) => participant.state_id);
  await ensureNoNonAggressionConflict(simulationId, payload.participantIds, opposingStateIds, 'Ulazak u rat protiv ove strane');
  await ensureNoUnWarEntryBan(simulationId, warId, payload.participantIds);

  for (const stateId of payload.participantIds) {
    if (activeStateIds.has(stateId)) {
      throw conflictError(
        `${stateRowById.get(stateId).name} vec aktivno ucestvuje u ovom ratu.`,
        'participant_already_active'
      );
    }

    await insertWarParticipant({ simulationId, warId, stateRow: stateRowById.get(stateId), side: payload.side, simulation });
    activeStateIds.add(stateId);
  }

  await recordWarJoined(simulationId, warId, payload.participantIds, opposingStateIds, payload.side);
  await bumpWarVersion(warId);
  return Number(warRow.id);
}

async function updateWarDetails(simulationId, warId, payload) {
  return withTransaction(async () => {
    const { warRow } = await loadActiveWarContext(simulationId, warId, payload.expectedVersion);

    await run(
      `
        UPDATE simulation_wars
        SET name = ?, side_a_name = ?, side_b_name = ?, version = version + 1
        WHERE id = ?;
      `,
      [payload.name, payload.sideAName, payload.sideBName, warId]
    );

    return Number(warRow.id);
  });
}

export { addWarParticipants, insertWarParticipant, joinWarParticipants, updateWarDetails };
