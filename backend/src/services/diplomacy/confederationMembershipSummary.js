import { describeMemberRules, nextRightsDemandPulse } from '../../../../shared/confederation/index.js';
import { describeConfederationPolicy } from '../../../../shared/confederation/confederationPolicy.js';
import { loadConfederationPolicy } from '../confederation/confederationPolicyService.js';
import { loadRightsNegotiation } from './rightsNegotiationRead.js';
import { all } from '../../config/database.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';

// Pregled obaveza clanice ka KF za karticu Odnosi (REQ-SW-646).
async function loadConfederationMembershipSummary(simulationId, stateId, { player } = {}) {
  const membership = await findMemberRules(simulationId, stateId);
  if (!membership) return null;

  const [timeline] = await all(
    'SELECT start_year, current_year, current_month FROM simulations WHERE id = ?;',
    [simulationId]
  );
  const relations = await listRelationRows(simulationId);
  const confederationId = membership.confederationStateId;
  const relationRow = relations.find((row) => (
    (row.stateAId === stateId && row.stateBId === confederationId)
    || (row.stateBId === stateId && row.stateAId === confederationId)
  ));
  const nextPulse = nextRightsDemandPulse({
    startYear: timeline?.start_year,
    currentYear: timeline?.current_year,
    currentMonth: timeline?.current_month
  });

  const policy = await loadConfederationPolicy(simulationId, confederationId);

  return {
    confederationId,
    confederationName: membership.confederationName,
    contributionPercent: membership.contributionPercent,
    unAllowed: membership.unAllowed,
    armyAllowed: membership.armyAllowed,
    armyLimit: membership.armyLimit,
    weaponLimits: membership.weaponLimits,
    universityControl: membership.universityControl,
    foreignAutonomy: membership.foreignAutonomy,
    isUnMember: membership.isUnMember,
    powerBias: membership.powerBias,
    independenceDesire: membership.independenceDesire,
    powerFocus: membership.powerFocus,
    independence: membership.independence,
    relationToConfederation: relationRow ? Number(relationRow.value) : 0,
    negotiation: await loadRightsNegotiation(simulationId, confederationId, stateId, player),
    rulesLabel: describeMemberRules(membership),
    // Politika ustupaka KF iz scenarija (REQ-SW-849).
    confederationPolicy: { key: policy.key, label: policy.label, description: describeConfederationPolicy(policy) },
    nextRightsDemand: nextPulse
      ? {
        year: nextPulse.year,
        month: nextPulse.month,
        label: `Januar ${nextPulse.year} (svake godine)`
      }
      : null
  };
}

export { loadConfederationMembershipSummary };
