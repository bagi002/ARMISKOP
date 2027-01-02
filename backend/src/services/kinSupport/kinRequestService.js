import {
  KIN_REQUEST_ACCEPTED_DELTA,
  KIN_REQUEST_KINDS,
  KIN_REQUEST_REFUSED_DELTA,
  decideKinRequest,
  describeKinRequestOutlook,
  isKinRequestKind
} from '../../../../shared/government/index.js';
import { withPhaseCache } from '../../repositories/cache/phaseCache.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { findPendingOfferBetween } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { insertKinRequest, listKinRequests } from '../../repositories/nationality/kinRequestRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { createDiplomacyOffer } from '../diplomacy/diplomacyOfferService.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';
import { conflictError, validationError } from '../warErrors.js';
import { assertRequestPossible, executeKinRequest } from './kinRequestActions.js';
import { buildDecisionContext, loadKinRequestWorld, loadMovementRequestState } from './kinRequestContext.js';
import { loadKinWarState, presentKinWarTargets } from './kinWarRequestContext.js';
import { loadKinSituation, loadSponsor } from './kinSupportContext.js';

// Zahtjevi maticne drzave drzavi koju je stvorila (REQ-SW-912..914, Issue #397): u bilo kom potezu,
// stvorena drzava (AI) prihvata ili odbija, ishod mijenja odnos i ide u istoriju odnosa i hroniku.
function optionalId(value, label) {
  return value === undefined || value === null || value === '' ? null : parsePositiveInteger(value, label);
}

async function loadDirectedMovement(simulationId, sponsor, movementId) {
  const { movements } = await loadKinSituation(simulationId, sponsor);
  const movement = movements.find((entry) => entry.id === movementId);
  if (!movement) throw conflictError('Ovu državu nije stvorila tvoja država.', 'movement_not_sponsored');
  if (!movement.canDirect) throw conflictError('Ovu državu vodi drugi igrač; dogovor ide kroz diplomatiju.', 'movement_player_led');
  return movement;
}

async function evaluate(simulationId, sponsor, payload) {
  const kind = String(payload?.kind ?? '');
  if (!isKinRequestKind(kind)) throw validationError('Nepoznat zahtjev.', 'kin_request_kind_invalid');
  const movement = await loadDirectedMovement(simulationId, sponsor, parsePositiveInteger(payload?.movementStateId, 'Stvorena država'));
  const world = await loadKinRequestWorld(simulationId, sponsor);
  const state = await loadMovementRequestState(world, movement);
  if (kind === 'declare_war') state.declareWar = await loadKinWarState(world, state);
  const targetStateId = optionalId(payload?.targetStateId, 'Ciljna država');
  const warId = optionalId(payload?.warId, 'Rat');
  const war = warId === null ? null : (state.wars.find((entry) => entry.warId === warId) ?? null);
  const target = { targetStateId, war, targetName: world.states.find((entry) => entry.id === targetStateId)?.name ?? '' };
  assertRequestPossible(world, state, kind, target);
  if (kind === 'alliance' && await findPendingOfferBetween(simulationId, 'alliance', sponsor.id, movement.id)) {
    throw conflictError('Ponuda saveza između vas već čeka odgovor.', 'kin_request_impossible');
  }
  const decision = decideKinRequest(kind, buildDecisionContext(world, state, kind, target));
  return { kind, movement, world, state, target, decision };
}

async function record(simulationId, sponsor, evaluation, outcome) {
  const { kind, movement, world, target, decision } = evaluation;
  const label = KIN_REQUEST_KINDS[kind].label;
  const note = decision.accepted
    ? `${movement.name} je po zahtjevu države ${sponsor.name} ${outcome.note}`
    : `${movement.name} odbija zahtjev države ${sponsor.name} (${label.toLowerCase()}): ${decision.reason}`;
  const requestId = await insertKinRequest(simulationId, {
    sponsorStateId: sponsor.id, movementStateId: movement.id, kind, targetStateId: target.targetStateId,
    warId: outcome.warId ?? target.war?.warId ?? null, turnNumber: world.turnNumber, accepted: decision.accepted, reason: note
  });
  await applyDiplomacyEvent(simulationId, {
    turn: world.turnNumber, stateAId: movement.id, stateBId: sponsor.id,
    kind: decision.accepted ? 'kin_request_accepted' : 'kin_request_refused',
    relationDelta: decision.accepted ? (KIN_REQUEST_KINDS[kind].cost <= 10 ? KIN_REQUEST_ACCEPTED_DELTA : 0) : KIN_REQUEST_REFUSED_DELTA,
    note, refKey: `kin_request:${requestId}`
  });
  return { requestId, accepted: decision.accepted, reason: decision.reason, note, warId: outcome.warId ?? null };
}

async function sendKinRequest(simulationIdValue, stateIdValue, payload) {
  const { id: simulationId } = await loadEconomySimulation(simulationIdValue);
  return runExclusive(async () => {
    const sponsor = await loadSponsor(simulationId, stateIdValue);
    // Ocjena cita budzete u sopstvenim transakcijama, pa ide prije transakcije izvrsenja; runExclusive cuva stanje.
    const evaluation = await evaluate(simulationId, sponsor, payload);
    if (evaluation.kind !== 'alliance') {
      return withTransaction(async () => {
        const outcome = evaluation.decision.accepted
          ? await executeKinRequest(evaluation.world, evaluation.state, evaluation.kind, evaluation.target)
          : { note: '' };
        return record(simulationId, sponsor, evaluation, outcome);
      });
    }
    // Savez: stvorena drzava salje ponudu maticnoj drzavi, a ona je prihvata u Odnosima (REQ-SW-913).
    const offerId = evaluation.decision.accepted
      ? await createDiplomacyOffer(simulationId, { fromStateId: evaluation.movement.id, toStateId: sponsor.id, kind: 'alliance', terms: {} })
      : null;
    const result = await withTransaction(() => record(simulationId, sponsor, evaluation, { note: 'ponudila savez' }));
    return { ...result, offerId };
  });
}

function presentOutlook(world, state, kind, target = {}) {
  const { score, reason } = decideKinRequest(kind, buildDecisionContext(world, state, kind, target));
  // Razlog prije slanja prikazuje samo objava rata (REQ-SW-932); ostale mete ne opterecuju odgovor.
  return { score, label: describeKinRequestOutlook(score), ...(kind === 'declare_war' ? { reason } : {}) };
}

// Opcije za panel: po stvorenoj drzavi sta se moze traziti i kakvi su izgledi (REQ-SW-914).
async function buildKinRequestOptions(simulationId, sponsor, movements) {
  const directed = movements.filter((movement) => movement.canDirect);
  if (!directed.length) return { movements: [], thirdStates: [], history: await listKinRequests(simulationId, sponsor.id) };
  const world = await loadKinRequestWorld(simulationId, sponsor);
  const thirdStates = world.states.filter((entry) => entry.id !== sponsor.id && !directed.some((movement) => movement.id === entry.id))
    .map((entry) => ({ stateId: entry.id, name: entry.name }));
  const options = [];
  for (const movement of directed) {
    const state = await loadMovementRequestState(world, movement);
    state.declareWar = await loadKinWarState(world, state);
    const stance = (kind) => Object.fromEntries(thirdStates.map((entry) => [entry.stateId, presentOutlook(world, state, kind, { targetStateId: entry.stateId })]));
    options.push({
      movementStateId: movement.id,
      name: movement.name,
      isExile: movement.isExile,
      relation: Math.round(state.relation),
      recentRequests: state.recentRequests,
      requestedThisTurn: [...state.requestedThisTurn],
      uprisingBlocker: state.uprisingBlocker,
      uprisingTargets: state.uprisingTargets.map((target) => ({ ...target, outlook: presentOutlook(world, state, 'uprising', { targetStateId: target.stateId }) })),
      wars: state.wars.map((war) => ({ warId: war.warId, name: war.name })),
      declareWar: presentKinWarTargets(world, state.declareWar, (targetStateId) => presentOutlook(world, state, 'declare_war', { targetStateId })),
      hasAlliance: state.hasAlliance,
      allianceBlocker: state.allianceBlocker,
      civilBalance: state.civilBalance,
      outlook: {
        alliance: presentOutlook(world, state, 'alliance'),
        military: presentOutlook(world, state, 'military'),
        joinWar: Object.fromEntries(state.wars.map((war) => [war.warId, presentOutlook(world, state, 'join_war', { war })])),
        stanceHostile: stance('stance_hostile'),
        stanceFriendly: stance('stance_friendly')
      }
    });
  }
  return {
    movements: options,
    thirdStates,
    history: await listKinRequests(simulationId, sponsor.id)
  };
}

// Mapa i susjedstvo se dijele medju stvorenim drzavama istog citanja.
function loadKinRequestOptions(simulationId, sponsor, movements) {
  return withPhaseCache(() => buildKinRequestOptions(simulationId, sponsor, movements));
}

export { loadKinRequestOptions, sendKinRequest };
