import { run } from '../config/database.js';
import { transferSelectionMessages, validateTransferSelection } from '../../../shared/map/index.js';
import { conflictError, validationError } from '../services/warErrors.js';
import { createMapDomain, toCells } from '../models/simulationMapModel.js';
import { resolveTerritorialActor } from './simulationBattleTerritorialActor.js';
import { listReservedBattleLocals } from './simulationBattleMapPlacementRepository.js';
import { transferMapTerritory } from './simulationMapMutationRepository.js';
import { findSimulationMap, saveMapOwnership } from './simulationMapRepository.js';
import { resolveConfederationMembersById } from './simulationConfederationWarRepository.js';
import {
  insertPeaceClause,
  resolveBoundParticipant
} from './simulationWarPeaceClauseSharedRepository.js';
import {
  buildRestorationPlan,
  calculateWarTerritoryDelta,
  ensureDonorAvailability,
  loadStateRows,
  recordTerritoryMovement
} from './simulationWarPeaceTerritoryLedgerRepository.js';

async function resolveClauseTerritorialActors(context, clause) {
  const fromParticipant = resolveBoundParticipant(
    context.participantRowById, context.signatoryIds, clause.fromParticipantId, 'Davalac teritorije'
  );
  const toParticipant = resolveBoundParticipant(
    context.participantRowById, context.signatoryIds, clause.toParticipantId, 'Primalac teritorije'
  );

  if (Number(fromParticipant.id) === Number(toParticipant.id)) {
    throw validationError('Davalac i primalac teritorije moraju biti različiti.', 'invalid_territory_clause_actors');
  }

  const membersByConfederationId = await resolveConfederationMembersById(context.simulationId);
  const common = {
    simulationId: context.simulationId,
    participantRows: context.participantRows,
    membersByConfederationId
  };
  const fromState = await resolveTerritorialActor({
    ...common, participantRow: fromParticipant,
    territorialStateId: clause.fromTerritorialStateId, roleLabel: 'Davalac teritorije'
  });
  const toState = await resolveTerritorialActor({
    ...common, participantRow: toParticipant,
    territorialStateId: clause.toTerritorialStateId, roleLabel: 'Primalac teritorije'
  });

  if (fromState.stateId === toState.stateId) {
    throw validationError(
      'Izabrani teritorijalni nosioci davaoca i primaoca moraju biti različite države.',
      'identical_territorial_actors'
    );
  }

  return { fromParticipant, toParticipant, fromState, toState };
}

// Nacin "celije na mapi" (REQ-SW-135): tacno izabrane celije, iznos = celije x velicina celije.
async function prepareSelectedCells(context, clause, movement) {
  const map = await findSimulationMap(context.simulationId);
  if (!map) throw validationError('Simulacija nema mapu za izbor ćelija.', 'peace_map_missing');
  const domain = createMapDomain(map);
  const locals = clause.mapCells.map((cell) => domain.localByCell.get(Number(cell)));
  const error = validateTransferSelection({
    domain,
    holders: map.holders,
    fromStateId: movement.fromStateId,
    toStateId: movement.toStateId,
    locals,
    reserved: await listReservedBattleLocals(context.simulationId, domain)
  });
  if (error) throw validationError(transferSelectionMessages[error], `peace_cells_${error}`);
  return { map, domain, locals, amount: locals.length * map.cellKm2 };
}

async function moveSelectedCells(selection, toStateId) {
  selection.locals.forEach((local) => {
    selection.map.holders[local] = toStateId;
    selection.map.officials[local] = toStateId;
  });
  await saveMapOwnership(selection.map);
  return toCells(selection.domain, selection.locals);
}

async function moveKm2(movement) {
  await run('UPDATE simulation_states SET territories = territories - ? WHERE id = ?;', [movement.amount, movement.fromStateId]);
  await run('UPDATE simulation_states SET territories = territories + ? WHERE id = ?;', [movement.amount, movement.toStateId]);
}

async function applyTerritoryTransferClause(context, clause, sequenceNumber) {
  const actors = await resolveClauseTerritorialActors(context, clause);
  const movement = { fromStateId: actors.fromState.stateId, toStateId: actors.toState.stateId, amount: clause.amountKm2 };
  const selection = clause.mapCells?.length ? await prepareSelectedCells(context, clause, movement) : null;
  if (selection) movement.amount = selection.amount;
  const stateRowsById = await loadStateRows(context.simulationId, [movement.fromStateId, movement.toStateId]);

  if (stateRowsById.size !== 2) {
    throw conflictError('Teritorijalni nosilac više nije dostupan.', 'peace_territorial_actor_missing');
  }

  await ensureDonorAvailability(context.simulationId, [movement], {
    message: 'Davalac nema dovoljno nerezervisane teritorije za odredbu.',
    code: 'peace_territory_unavailable'
  });
  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: clause.type,
    fromParticipantId: Number(actors.fromParticipant.id),
    toParticipantId: Number(actors.toParticipant.id),
    fromStateName: actors.fromParticipant.state_name_snapshot,
    toStateName: actors.toParticipant.state_name_snapshot,
    amount: movement.amount,
    mapCells: selection ? clause.mapCells : null
  });

  await moveKm2(movement);
  const cells = selection
    ? await moveSelectedCells(selection, movement.toStateId)
    : await transferMapTerritory({
      simulationId: context.simulationId,
      fromStateId: movement.fromStateId,
      toStateId: movement.toStateId,
      anchor: clause.mapAnchor ?? null,
      recognized: true,
      exactKm2: movement.amount
    });
  await recordTerritoryMovement(context, clauseId, 1, 'direct', movement, stateRowsById, cells);
}

async function applyTerritoryRestorationClause(context, sequenceNumber) {
  const deltaByStateId = await calculateWarTerritoryDelta(context.warId, context.agreementId);
  const plan = buildRestorationPlan(deltaByStateId);
  const stateIds = [...new Set(plan.flatMap((movement) => [movement.fromStateId, movement.toStateId]))];
  const stateRowsById = await loadStateRows(context.simulationId, stateIds);

  if (stateRowsById.size !== stateIds.length) {
    throw conflictError('Država iz istorije teritorijalnih promjena više nije dostupna.', 'peace_restoration_state_missing');
  }

  await ensureDonorAvailability(context.simulationId, plan);
  const clauseId = await insertPeaceClause(context.simulationId, context.agreementId, sequenceNumber, {
    type: 'territory_restoration'
  });

  for (const [index, movement] of plan.entries()) {
    await moveKm2(movement);
    const cells = await transferMapTerritory({
      simulationId: context.simulationId,
      fromStateId: movement.fromStateId,
      toStateId: movement.toStateId,
      preferWarChanges: true,
      recognized: true,
      exactKm2: movement.amount
    });
    await recordTerritoryMovement(context, clauseId, index + 1, 'restoration', movement, stateRowsById, cells);
  }
}

export { applyTerritoryRestorationClause, applyTerritoryTransferClause };
