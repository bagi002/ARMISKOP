import { createEmptyMemberMetrics, loadUnMemberMetrics } from './simulationUnMemberMetricsRepository.js';
import { filterResolutionRowsForState, listEnforceableUnResolutionRows } from './simulationUnPolicyReadRepository.js';
import { buildUnPolicyForMember } from './simulationUnPolicyRules.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';
import {
  resolveGrossTerritoryIncome,
  resolvePercentageContribution
} from '../services/territoryIncomePolicy.js';

function buildComplianceRow(memberRow, metrics, resolutionRows, rulesByResolutionId) {
  const stateId = Number(memberRow.state_id);
  const { policy, limits } = buildUnPolicyForMember(
    filterResolutionRowsForState(resolutionRows, stateId),
    rulesByResolutionId,
    metrics
  );
  const violations = limits.filter((limit) => limit.isViolated);
  const budget = Number(memberRow.state_budget ?? 0);
  const grossTerritoryIncome = resolveGrossTerritoryIncome(metrics.territory);

  return {
    stateId,
    stateName: memberRow.state_name,
    isConfederation: Number(memberRow.is_confederation ?? 0) === 1,
    budget,
    territory: metrics.territory,
    armyPoints: Math.round(metrics.armyPoints),
    marketPurchaseBan: policy.marketPurchaseBan,
    blockedCategories: policy.blockedCategories,
    unTaxPercent: policy.unTaxPercent,
    grossTerritoryIncome,
    estimatedTaxAmount: resolvePercentageContribution(grossTerritoryIncome, policy.unTaxPercent),
    budgetFine: policy.budgetFine,
    limits,
    violations,
    violationCount: violations.length
  };
}

// Tabla nadzora (REQ-SW-041): stvarno dejstvo svih vazecih rezolucija na svaku
// aktivnu clanicu, zajedno sa obavezama, prekrsajima i sankcijama.
async function buildUnComplianceBoard(simulationId, memberRows) {
  if (memberRows.length === 0) {
    return [];
  }

  const resolutionRows = await listEnforceableUnResolutionRows(simulationId);
  const rulesByResolutionId = await mapUnResolutionRulesByResolutionId(simulationId);
  const metricsByStateId = await loadUnMemberMetrics(simulationId);

  return memberRows.map((memberRow) => {
    const metrics = metricsByStateId.get(Number(memberRow.state_id)) ?? createEmptyMemberMetrics();
    return buildComplianceRow(memberRow, metrics, resolutionRows, rulesByResolutionId);
  });
}

export { buildUnComplianceBoard };
