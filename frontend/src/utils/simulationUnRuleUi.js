import { categoryLabelByValue, categoryOptions } from './simulationUnPresentationUi';
import { unClauseGroups, unRuleTypeCatalog } from './simulationUnRuleCatalogUi';
import { createDefaultResolutionDraft, hasProvisions } from './simulationUnResolutionDraftUi';

function toggleClauseType(draft, kind, ruleType) {
  const clauseState = draft.clauses[kind];
  const isEnabled = clauseState.enabled.includes(ruleType);

  return {
    ...draft,
    clauses: {
      ...draft.clauses,
      [kind]: {
        ...clauseState,
        enabled: isEnabled
          ? clauseState.enabled.filter((enabledType) => enabledType !== ruleType)
          : [...clauseState.enabled, ruleType]
      }
    }
  };
}

function setClauseValue(draft, kind, ruleType, value) {
  const clauseState = draft.clauses[kind];

  return {
    ...draft,
    clauses: {
      ...draft.clauses,
      [kind]: {
        ...clauseState,
        values: { ...clauseState.values, [ruleType]: value }
      }
    }
  };
}

function buildRuleValues(ruleType, value) {
  const editor = unRuleTypeCatalog[ruleType].editor;

  if (editor === 'toggle') return [{ category: null, amount: null }];
  if (editor === 'categories') return (value ?? []).map((category) => ({ category, amount: null }));
  if (editor === 'amount') return [{ category: null, amount: Number(value) }];

  return Object.entries(value ?? {})
    .filter(([, categoryValue]) => categoryValue !== '' && categoryValue !== null && categoryValue !== undefined)
    .map(([category, categoryValue]) => ({ category, amount: Number(categoryValue) }));
}

// Jedno pravilo iz nacrta postaje po jedno pravilo za svaku izabranu clanicu (REQ-SW-204).
function buildRuleTargets(kind, target, memberStates) {
  if (kind === 'sanction' || target?.scope !== 'states') {
    return [{ targetScope: 'global', targetStateId: null, targetStateName: null }];
  }

  return target.stateIds.map((stateId) => ({
    targetScope: 'state',
    targetStateId: Number(stateId),
    targetStateName: memberStates.find((state) => Number(state.stateId) === Number(stateId))?.stateName ?? null
  }));
}

function buildClauseRules(kind, clauseState, memberStates) {
  return clauseState.enabled.flatMap((ruleType) => {
    const targets = buildRuleTargets(kind, clauseState.targets?.[ruleType], memberStates);
    return buildRuleValues(ruleType, clauseState.values[ruleType]).flatMap((ruleValue) =>
      targets.map((target) => ({ kind, type: ruleType, ...ruleValue, ...target }))
    );
  });
}

function buildResolutionRulesPayload(draft, memberStates = []) {
  if (!hasProvisions(draft)) {
    return [];
  }

  return unClauseGroups.flatMap((clauseGroup) => buildClauseRules(clauseGroup.kind, draft.clauses[clauseGroup.kind], memberStates));
}

function describeUnRuleTarget(rule) {
  if (rule.kind === 'sanction') return 'članica koja krši obavezu';
  return rule.targetScope === 'state' ? rule.targetStateName ?? 'izabrana članica' : 'sve članice';
}

function describeUnRule(rule) {
  const definition = unRuleTypeCatalog[rule.type];
  const categoryLabel = rule.category ? categoryLabelByValue[rule.category] ?? rule.category : '';

  if (rule.type === 'market_embargo') {
    return 'Zabranjena kupovina naoružanja sa marketa';
  }

  if (rule.type === 'category_embargo') {
    return `Zabranjena kupovina: ${categoryLabel}`;
  }

  if (rule.type === 'un_tax') {
    return `UN taksa ${Number(rule.amount ?? 0).toLocaleString('sr-RS')}% bruto prihoda po potezu`;
  }

  if (rule.type === 'budget_fine') {
    return `Novčana kazna ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} EUR po potezu`;
  }

  if (rule.type === 'army_points_limit') {
    return `Najviše ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} poena vojske`;
  }

  if (rule.type === 'territory_limit') {
    return `Najviše ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} teritorija`;
  }

  if (rule.type === 'category_quantity_limit') {
    return `${categoryLabel}: najviše ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} komada`;
  }

  return definition?.label ?? rule.type;
}

export {
  buildResolutionRulesPayload,
  categoryLabelByValue,
  categoryOptions,
  createDefaultResolutionDraft,
  describeUnRule,
  describeUnRuleTarget,
  setClauseValue,
  toggleClauseType,
  unClauseGroups,
  unRuleTypeCatalog
};
