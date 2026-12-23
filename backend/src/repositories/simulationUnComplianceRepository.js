import { createEmptyMemberMetrics, loadUnMemberMetrics } from './simulationUnMemberMetricsRepository.js';
import { listEnforceableUnResolutionRows } from './simulationUnPolicyReadRepository.js';
import { buildUnPolicyForMember } from './simulationUnPolicyRules.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';
import { loadStateTurnIncomes } from './simulationStateIncomeRepository.js';
import { resolvePercentageContribution } from '../services/territoryIncomePolicy.js';
import { scaleByBonus } from '../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from './simulationGovernmentBonusRepository.js';

// Diplomata u vladi clanice smanjuje UN taksu (REQ-SW-308); naplata koristi istu procenu.
function buildComplianceRow(memberRow, metrics, resolutionRows, rulesByResolutionId, incomesByState, governmentBonuses) {
  const stateId = Number(memberRow.state_id);
  const { policy, limits } = buildUnPolicyForMember(resolutionRows, rulesByResolutionId, metrics, stateId);
  const violations = limits.filter((limit) => limit.isViolated);
  const budget = Number(memberRow.state_budget ?? 0);
  const grossIncome = Number(incomesByState.get(stateId)?.grossIncome ?? 0);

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
    grossIncome,
    estimatedTaxAmount: scaleByBonus(
      resolvePercentageContribution(grossIncome, policy.unTaxPercent),
      bonusesOf(governmentBonuses, stateId),
      'unTax'
    ),
    budgetFine: policy.budgetFine,
    limits,
    violations,
    violationCount: violations.length
  };
}

// Tabla nadzora (REQ-SW-041): stvarno dejstvo svih vazecih rezolucija na svaku
// aktivnu clanicu, zajedno sa obavezama, prekrsajima i sankcijama. Osnovica UN takse je
// bruto prihod poteza; bez zadatih prihoda (prikaz) procenjuje se iz trenutnog stanja.
async function loadUnComplianceContext(simulationId, memberRows, incomesByState = null) {
  if (memberRows.length === 0) return { board: [], enforceableRows: [], buildRows: () => [] };

  const enforceableRows = await listEnforceableUnResolutionRows(simulationId);
  const rulesByResolutionId = await mapUnResolutionRulesByResolutionId(simulationId);
  const metricsByStateId = await loadUnMemberMetrics(simulationId);
  const incomes = incomesByState ?? (await loadStateTurnIncomes(simulationId)).incomes;
  const governmentBonuses = await loadSimulationGovernmentBonuses(simulationId);
  const buildRows = (resolutionRows) => memberRows.map((memberRow) => {
    const metrics = metricsByStateId.get(Number(memberRow.state_id)) ?? createEmptyMemberMetrics();
    return buildComplianceRow(memberRow, metrics, resolutionRows, rulesByResolutionId, incomes, governmentBonuses);
  });

  return { board: buildRows(enforceableRows), enforceableRows, buildRows };
}

async function buildUnComplianceBoard(simulationId, memberRows, incomesByState = null) {
  return (await loadUnComplianceContext(simulationId, memberRows, incomesByState)).board;
}

export { buildUnComplianceBoard, loadUnComplianceContext };
