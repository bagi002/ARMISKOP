import { all } from '../config/database.js';
import { loadUnMemberMetricsForState } from './simulationUnMemberMetricsRepository.js';
import { buildUnPolicyForMember, createDefaultUnPolicy } from './simulationUnPolicyRules.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';

// Sprovode se samo usvojene trajne rezolucije koje nisu zamenjene ili ukinute
// i zaista sadrze mere. Zamena se cuva kao policy sa vezom ka prethodnoj
// rezoluciji, dok jednokratna repeal rezolucija nikada nije aktivna.
async function listEnforceableUnResolutionRows(simulationId) {
  return all(
    `
      SELECT id, resolution_number, title, target_scope, target_state_id
      FROM simulation_un_resolutions
      WHERE simulation_id = ?
        AND status = 'adopted'
        AND resolution_type = 'policy'
        AND is_revoked = 0
        AND EXISTS (
          SELECT 1
          FROM simulation_un_resolution_rules rule
          WHERE rule.simulation_id = simulation_un_resolutions.simulation_id
            AND rule.resolution_id = simulation_un_resolutions.id
        )
      ORDER BY resolution_number ASC, id ASC;
    `,
    [simulationId]
  );
}

function filterResolutionRowsForState(resolutionRows, stateId) {
  return resolutionRows.filter(
    (resolutionRow) =>
      resolutionRow.target_scope === 'global' || Number(resolutionRow.target_state_id) === Number(stateId)
  );
}

async function resolveUnMemberPolicyState(simulationId, stateId) {
  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow) {
    return { isUnMember: false, policy: createDefaultUnPolicy(), limits: [] };
  }

  const resolutionRows = filterResolutionRowsForState(await listEnforceableUnResolutionRows(simulationId), stateId);

  if (resolutionRows.length === 0) {
    return { isUnMember: true, policy: createDefaultUnPolicy(), limits: [] };
  }

  const rulesByResolutionId = await mapUnResolutionRulesByResolutionId(simulationId);
  const metrics = await loadUnMemberMetricsForState(simulationId, stateId);

  return { isUnMember: true, ...buildUnPolicyForMember(resolutionRows, rulesByResolutionId, metrics) };
}

async function resolveUnPolicyForMemberState(simulationId, stateId) {
  return (await resolveUnMemberPolicyState(simulationId, stateId)).policy;
}

async function resolveUnPurchaseRestrictionForState(simulationId, stateId, marketCategory) {
  const policy = await resolveUnPolicyForMemberState(simulationId, stateId);

  if (policy.marketPurchaseBan) {
    return {
      isBlocked: true,
      message: 'UN rezolucije zabranjuju kupovinu naoruzanja sa marketa za ovu drzavu.'
    };
  }

  if (policy.blockedCategories.includes(marketCategory)) {
    return {
      isBlocked: true,
      message: 'UN rezolucije zabranjuju kupovinu ove kategorije naoruzanja za ovu drzavu.'
    };
  }

  return {
    isBlocked: false,
    message: ''
  };
}

export {
  filterResolutionRowsForState,
  listEnforceableUnResolutionRows,
  resolveUnMemberPolicyState,
  resolveUnPolicyForMemberState,
  resolveUnPurchaseRestrictionForState
};
