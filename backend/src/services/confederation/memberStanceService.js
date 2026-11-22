import {
  applyStanceDelta,
  deltaForContributionChange,
  deltaForRightsOutcome
} from '../../../../shared/confederation/index.js';
import {
  findMemberRules,
  saveMemberStance
} from '../../repositories/confederation/confederationRulesRepository.js';

// Stav clanice se postavlja samo automatski (REQ-SW-669 / REQ-SW-670): drift na interakcijama i raspored AI.

async function applyMemberStanceDelta(simulationId, memberStateId, delta) {
  if (!delta) return null;
  const membership = await findMemberRules(simulationId, memberStateId);
  if (!membership || membership.stanceLocked) return null;
  const result = applyStanceDelta(membership, delta);
  if (!result.changed) return result;
  await saveMemberStance(simulationId, memberStateId, result.after);
  return result;
}

async function applyRightsStanceDrift(simulationId, memberStateId, outcome) {
  return applyMemberStanceDelta(simulationId, memberStateId, deltaForRightsOutcome(outcome));
}

async function applyContributionStanceDrift(simulationId, memberStateId, beforePercent, afterPercent) {
  return applyMemberStanceDelta(
    simulationId,
    memberStateId,
    deltaForContributionChange(beforePercent, afterPercent)
  );
}

export {
  applyContributionStanceDrift,
  applyMemberStanceDelta,
  applyRightsStanceDrift
};
