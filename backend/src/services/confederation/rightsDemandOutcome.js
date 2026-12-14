import { RELATION_DELTAS } from '../../../../shared/diplomacy/relationPolicy.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { applyRightsStanceDrift } from './memberStanceService.js';

// Posljedice odgovora KF na zahtjev republike (REQ-SW-614 / REQ-SW-669 / REQ-SW-745):
// prihvat (i djelimican) malo popravlja odnos KF–clanica, odbijanje ga kvari; oba pomjeraju stav clanice.
// Poziva se unutar transakcije odgovora; vraca napomenu za ishod ili null.

function memberOf(decision) {
  const memberId = Number(decision.payload?.memberId);
  return Number.isFinite(memberId) ? memberId : null;
}

async function applyRightsDemandAccepted(simulationId, decision, executedPayload, extras, turnNumber) {
  const memberId = memberOf(decision);
  if (memberId === null) return null;
  await applyDiplomacyEvent(simulationId, {
    kind: 'rights_demand_accepted',
    stateAId: decision.stateId,
    stateBId: memberId,
    relationDelta: RELATION_DELTAS.rightsDemandAccepted,
    turn: turnNumber,
    note: 'Prihvacen zahtjev republike za prava/budzet',
    refKey: `rights-demand-accept:${decision.id}`
  });
  await applyRightsStanceDrift(simulationId, memberId, {
    accepted: true,
    hadCounter: extras.contributionPercent != null || extras.rules != null,
    grantedRights: Boolean(executedPayload?.rules)
  });
  return `Odnos KF–clanica +${RELATION_DELTAS.rightsDemandAccepted}.`;
}

async function applyRightsDemandRejected(simulationId, decision, turnNumber) {
  const memberId = memberOf(decision);
  if (memberId === null) return null;
  await applyDiplomacyEvent(simulationId, {
    kind: 'rights_demand_rejected',
    stateAId: decision.stateId,
    stateBId: memberId,
    relationDelta: RELATION_DELTAS.rightsDemandRejected,
    turn: turnNumber,
    note: 'Odbijen zahtjev republike za prava/budzet',
    refKey: `rights-demand-reject:${decision.id}`
  });
  await applyRightsStanceDrift(simulationId, memberId, { accepted: false });
  return `Odnos KF–clanica ${RELATION_DELTAS.rightsDemandRejected}.`;
}

export { applyRightsDemandAccepted, applyRightsDemandRejected };
