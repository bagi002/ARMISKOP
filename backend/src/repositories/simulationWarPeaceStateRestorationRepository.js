import { all, run } from '../config/database.js';
import { restorationSelectionMessages, validateRestorationSelection } from '../../../shared/map/index.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { countCellsByState, createMapDomain } from '../models/simulationMapModel.js';
import { resolveTerritorialActor } from './simulationBattleTerritorialActor.js';
import { listReservedBattleLocals } from './simulationBattleMapPlacementRepository.js';
import { resolveConfederationMembersById } from './simulationConfederationWarRepository.js';
import { syncSimulationCities } from './simulationCitySeedRepository.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';
import { insertPeaceClause, resolveBoundParticipant } from './simulationWarPeaceClauseSharedRepository.js';

async function loadRestoredState(simulationId, stateId) {
  const [row] = await all(
    'SELECT id, name, is_confederation, is_un_entity FROM simulation_states WHERE simulation_id = ? AND id = ?;',
    [simulationId, stateId]
  );
  if (!row) throw validationError('Drzava za obnovu ne postoji u ovoj simulaciji.', 'restored_state_missing');
  if (Number(row.is_confederation) === 1 || Number(row.is_un_entity) === 1) {
    throw validationError('Obnoviti se moze samo drzava (ne konfederacija ni UN).', 'restored_state_invalid');
  }
  return row;
}

async function resolveDonor(context, clause) {
  const participant = resolveBoundParticipant(context.participantRowById, context.signatoryIds, clause.fromParticipantId, 'Davalac teritorije');
  const actor = await resolveTerritorialActor({
    simulationId: context.simulationId,
    participantRows: context.participantRows,
    membersByConfederationId: await resolveConfederationMembersById(context.simulationId),
    participantRow: participant,
    territorialStateId: clause.fromTerritorialStateId,
    roleLabel: 'Davalac teritorije'
  });
  return { participant, stateId: actor.stateId };
}

// Obnova drzave bez teritorije (REQ-SW-221): izabrane celije davaoca postaju stvarna i zvanicna
// teritorija obnovljene drzave, km2 prelaze, a gradovi i glavni grad se uskladjuju.
async function applyStateRestorationClause(context, clause, sequenceNumber) {
  const restored = await loadRestoredState(context.simulationId, clause.restoredStateId);
  const donor = await resolveDonor(context, clause);
  if (donor.stateId === Number(restored.id)) throw validationError('Davalac ne moze obnoviti sam sebe.', 'restored_state_is_donor');

  const map = await findSimulationMap(context.simulationId);
  if (!map) throw validationError('Simulacija nema mapu za izbor celija.', 'peace_map_missing');
  if ((countCellsByState(map.holders).get(Number(restored.id)) ?? 0) > 0) {
    throw conflictError(`${restored.name} ima teritoriju; obnoviti se moze samo drzava bez teritorije.`, 'restored_state_has_territory');
  }
  const domain = createMapDomain(map);
  const locals = clause.mapCells.map((cell) => domain.localByCell.get(Number(cell)));
  const error = validateRestorationSelection({
    domain,
    holders: map.holders,
    fromStateId: donor.stateId,
    locals,
    reserved: await listReservedBattleLocals(context.simulationId, domain)
  });
  if (error) throw validationError(restorationSelectionMessages[error], `state_restoration_${error}`);

  const amount = locals.length * map.cellKm2;
  locals.forEach((local) => {
    map.holders[local] = Number(restored.id);
    map.officials[local] = Number(restored.id);
  });
  await saveMapOwnership(map);
  await run('UPDATE simulation_states SET territories = MAX(0, territories - ?) WHERE id = ?;', [amount, donor.stateId]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [amount, Number(restored.id)]);
  await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: 'state_restoration',
    fromParticipantId: Number(donor.participant.id),
    fromStateName: donor.participant.state_name_snapshot,
    toStateName: restored.name,
    amount,
    mapCells: clause.mapCells,
    parameters: { restoredStateId: Number(restored.id), donorStateId: donor.stateId }
  });
  await syncSimulationCities(context.simulationId);
}

export { applyStateRestorationClause };
