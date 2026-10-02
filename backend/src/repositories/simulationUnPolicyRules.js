import { resolveMetricValueForCondition } from './simulationUnMemberMetricsRepository.js';

const limitTypeToMetric = {
  army_points_limit: 'army_points_max',
  territory_limit: 'territory_max',
  category_quantity_limit: 'category_quantity_max'
};

function createDefaultUnPolicy() {
  return {
    marketPurchaseBan: false,
    blockedCategories: [],
    unTaxPercent: 0,
    budgetFine: 0
  };
}

function createPolicyDraft() {
  return {
    marketPurchaseBan: false,
    blockedCategoriesSet: new Set(),
    unTaxPercent: 0,
    budgetFine: 0
  };
}

function applyRuleToPolicyDraft(policyDraft, rule) {
  if (rule.type === 'market_embargo') {
    policyDraft.marketPurchaseBan = true;
    return;
  }

  if (rule.type === 'category_embargo' && rule.category) {
    policyDraft.blockedCategoriesSet.add(rule.category);
    return;
  }

  if (rule.type === 'un_tax') {
    policyDraft.unTaxPercent += Math.max(0, Number(rule.amount ?? 0));
    return;
  }

  if (rule.type === 'budget_fine') {
    policyDraft.budgetFine += Math.max(0, Number(rule.amount ?? 0));
  }
}

function buildResolutionLimit(resolutionRow, rule, metrics) {
  const metricType = limitTypeToMetric[rule.type];
  const threshold = Number(rule.amount);

  if (!metricType || !Number.isFinite(threshold)) {
    return null;
  }

  const currentValue = Number(resolveMetricValueForCondition(metrics, metricType, rule.category) ?? 0);

  return {
    resolutionId: Number(resolutionRow.id),
    resolutionNumber: Number(resolutionRow.resolution_number),
    resolutionTitle: resolutionRow.title,
    limitType: rule.type,
    category: rule.category ?? null,
    threshold,
    currentValue,
    isViolated: currentValue > threshold
  };
}

// Pravilo vazi za clanicu ako je upuceno svim clanicama ili bas njoj (REQ-SW-204);
// bez zadate clanice (stateId = null) uzimaju se sva pravila.
function isRuleApplicableToState(rule, stateId) {
  if (stateId === null || rule.kind === 'sanction' || rule.targetScope !== 'state') {
    return true;
  }

  return Number(rule.targetStateId) === Number(stateId);
}

// Zbirno dejstvo svih vazecih rezolucija na jednu clanicu: mere koje vaze
// odmah, obaveze (limiti) i sankcije koje se aktiviraju cim clanica prekrsi
// bilo koji limit te iste rezolucije koji se na nju odnosi.
function buildUnPolicyForMember(resolutionRows, rulesByResolutionId, metrics, stateId = null) {
  const policyDraft = createPolicyDraft();
  const limits = [];

  for (const resolutionRow of resolutionRows) {
    const rules = (rulesByResolutionId.get(Number(resolutionRow.id)) ?? []).filter((rule) => isRuleApplicableToState(rule, stateId));
    const resolutionLimits = [];

    for (const rule of rules) {
      if (rule.kind === 'restriction') {
        applyRuleToPolicyDraft(policyDraft, rule);
        continue;
      }

      if (rule.kind !== 'limit') {
        continue;
      }

      const limit = buildResolutionLimit(resolutionRow, rule, metrics);

      if (limit) {
        resolutionLimits.push(limit);
      }
    }

    limits.push(...resolutionLimits);

    if (!resolutionLimits.some((limit) => limit.isViolated)) {
      continue;
    }

    for (const rule of rules) {
      if (rule.kind === 'sanction') {
        applyRuleToPolicyDraft(policyDraft, rule);
      }
    }
  }

  return {
    policy: {
      marketPurchaseBan: policyDraft.marketPurchaseBan,
      blockedCategories: [...policyDraft.blockedCategoriesSet],
      unTaxPercent: policyDraft.unTaxPercent,
      budgetFine: policyDraft.budgetFine
    },
    limits
  };
}

export { buildUnPolicyForMember, createDefaultUnPolicy, isRuleApplicableToState };
