import { effectiveWeaponLimits, raisesForeignAutonomy, WEAPON_LIMIT_CATEGORIES } from '../../../../shared/confederation/index.js';
import { RELATION_DELTAS } from '../../../../shared/diplomacy/relationPolicy.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { applyRightsStanceDrift } from './memberStanceService.js';

// Posljedice odgovora KF na zahtjev republike (REQ-SW-614 / REQ-SW-669 / REQ-SW-745):
// prihvat (i djelimican) malo popravlja odnos KF–clanica, odbijanje ga kvari; oba pomjeraju stav clanice.
// Poziva se unutar transakcije odgovora; vraca napomenu za ishod ili null.

function memberOf(decision) {
  const memberId = Number(decision.payload?.memberId);
  return Number.isFinite(memberId) ? memberId : null;
}

function expandedRights(before, after) {
  if (after.unAllowed && !before.unAllowed) return true;
  if (raisesForeignAutonomy(after.foreignAutonomy, before.foreignAutonomy)) return true;
  if (!after.armyAllowed) return false;
  if (!before.armyAllowed || (after.armyLimit ?? Infinity) > (before.armyLimit ?? Infinity)) return true;
  const oldLimits = effectiveWeaponLimits(before);
  const newLimits = effectiveWeaponLimits(after);
  return WEAPON_LIMIT_CATEGORIES.some(({ category }) =>
    (newLimits?.[category] ?? Infinity) > (oldLimits?.[category] ?? Infinity));
}

async function applyRightsDemandAccepted(simulationId, decision, previousRules, extras, turnNumber) {
  const memberId = memberOf(decision);
  if (memberId === null) return null;
  const appliedRules = await findMemberRules(simulationId, memberId);
  if (!appliedRules) return null;
  const grantedRights = expandedRights(previousRules, appliedRules);
  if (!grantedRights && appliedRules.contributionPercent >= previousRules.contributionPercent) return null;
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
    grantedRights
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
