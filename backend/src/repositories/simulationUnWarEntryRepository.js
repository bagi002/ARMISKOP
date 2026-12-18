import { findUnUprising } from './un/unUprisingRepository.js';
import { all } from '../config/database.js';
import { ensureNoNonAggressionConflict } from './simulationPeaceObligationRepository.js';
import { ensureNoUnWarEntryBan } from './simulationUnMeasureEnforcementRepository.js';
import { listMeasuresByResolutionId, updateUnMeasureResult } from './simulationUnMeasureRepository.js';
import { insertWarParticipant } from './simulationWarParticipantRepository.js';
import { isForeignToIndependenceWar } from './independenceWar/independenceWarRulesRepository.js';
import { findSimulationTimeline, listWarParticipantRows } from './simulationWarSharedRepository.js';
import { bumpWarVersion } from './simulationWarWriteHelpers.js';

async function resolveEntryOutcome(simulationId, measure, state, participants) {
  const participant = participants.find(
    (row) => row.status === 'active' && Number(row.state_id) === state.stateId
  );
  if (participant) {
    return participant.side === measure.warSide ? 'already_active' : 'opposing_side';
  }
  const opposingStateIds = participants
    .filter((row) => row.status === 'active' && row.side !== measure.warSide)
    .map((row) => row.state_id);
  try {
    await ensureNoNonAggressionConflict(simulationId, [state.stateId], opposingStateIds, 'Ulazak u rat');
    await ensureNoUnWarEntryBan(simulationId, measure.warId, [state.stateId]);
  } catch {
    return 'blocked';
  }
  return 'joined';
}

// Usvojena obaveza ulaska: navedene drzave odmah ulaze u rat na zadatu stranu.
// Drzave koje to ne mogu (vec ratuju, pakt o nenapadanju, zabrana UN) preskacu se uz razlog.
async function applyUnWarEntryObligations(simulationId, resolutionId) {
  const measures = await listMeasuresByResolutionId(simulationId, resolutionId);
  for (const measure of measures.filter((entry) => entry.measureType === 'war_entry')) {
    await applyWarEntryMeasure(simulationId, measure);
  }
}

async function applyWarEntryMeasure(simulationId, measure) {
  const [warRow] = await all('SELECT id, status FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [
    simulationId,
    measure.warId
  ]);
  if (!warRow || warRow.status !== 'active') {
    await updateUnMeasureResult(measure.id, measure.states.map((state) => ({ ...state, outcome: 'war_inactive' })));
    return;
  }

  if (await findUnUprising(simulationId, measure.warId)) {
    await updateUnMeasureResult(measure.id, measure.states.map((state) => ({ ...state, outcome: 'blocked' })));
    return;
  }

  const simulation = await findSimulationTimeline(simulationId);
  const participants = await listWarParticipantRows(measure.warId);
  const result = [];
  for (const state of measure.states) {
    // Treca drzava ne ulazi u rat za nezavisnost ni ustanak ni po rezoluciji UN (REQ-SW-905).
    const outcome = (await isForeignToIndependenceWar(measure.warId, state.stateId))
      ? 'blocked'
      : await resolveEntryOutcome(simulationId, measure, state, participants);
    if (outcome === 'joined') {
      const [stateRow] = await all('SELECT id, name, is_confederation FROM simulation_states WHERE id = ?;', [state.stateId]);
      await insertWarParticipant({ simulationId, warId: measure.warId, stateRow, side: measure.warSide, simulation });
      participants.push({ state_id: state.stateId, side: measure.warSide, status: 'active' });
    }
    result.push({ ...state, outcome });
  }
  await bumpWarVersion(measure.warId);
  await updateUnMeasureResult(measure.id, result);
}

export { applyUnWarEntryObligations };
