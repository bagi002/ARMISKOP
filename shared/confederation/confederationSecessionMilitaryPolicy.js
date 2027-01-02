import { isProStrongConfederation, isSecessionThreat, SECESSION_DESIRE_MIN } from './confederationWarJoinPolicy.js';
import { normalizeMemberStance } from './memberStancePolicy.js';

// Vojna utrka KF protiv clanica koje teze otcjepljenju (REQ-SW-692):
// 1) prvo KF + lojalne clanice > separatist; 2) zatim federalna vojska KF > separatist.

function listSecessionistMembers(members = []) {
  return members.filter((member) => isSecessionThreat(member));
}

function listLoyalMemberIds(members = [], excludeStateId = null) {
  return members
    .filter((member) => {
      if (excludeStateId != null && Number(member.stateId) === Number(excludeStateId)) return false;
      return isProStrongConfederation(member);
    })
    .map((member) => Number(member.stateId));
}

function pointsOf(pointsByStateId, stateId) {
  return Number(pointsByStateId.get(Number(stateId)) ?? 0);
}

function assessSecessionMilitaryPressure({
  confederationStateId,
  members = [],
  pointsByStateId = new Map()
}) {
  const threats = listSecessionistMembers(members).map((member) => {
    const stance = normalizeMemberStance(member).stance ?? member;
    const threatPoints = pointsOf(pointsByStateId, member.stateId);
    const federalPoints = pointsOf(pointsByStateId, confederationStateId);
    const loyalIds = listLoyalMemberIds(members, member.stateId);
    const loyalPoints = loyalIds.reduce((sum, id) => sum + pointsOf(pointsByStateId, id), 0);
    const combinedPoints = federalPoints + loyalPoints;
    return {
      stateId: Number(member.stateId),
      name: member.name ?? `Država ${member.stateId}`,
      independenceDesire: stance.independenceDesire,
      threatPoints,
      federalPoints,
      loyalPoints,
      combinedPoints,
      combinedBehind: combinedPoints <= threatPoints,
      federalBehind: federalPoints <= threatPoints
    };
  });

  const anyCombinedBehind = threats.some((entry) => entry.combinedBehind);
  const anyFederalBehind = threats.some((entry) => entry.federalBehind);
  // Prioritet B pa A: jaci boost dok kombinovana snaga zaostaje.
  let forceTargetFactor = 1;
  if (anyCombinedBehind) {
    forceTargetFactor = 1.55;
  } else if (anyFederalBehind) {
    forceTargetFactor = 1.3;
  }

  return {
    threats,
    anyCombinedBehind,
    anyFederalBehind,
    forceTargetFactor,
    active: threats.length > 0 && (anyCombinedBehind || anyFederalBehind)
  };
}

export {
  SECESSION_DESIRE_MIN,
  assessSecessionMilitaryPressure,
  listLoyalMemberIds,
  listSecessionistMembers
};
