import { categoryLabelByValue, categoryOptions } from './simulationUnPresentationUi';
import { unClauseGroups, unRuleTypeCatalog } from './simulationUnRuleCatalogUi';

function createEmptyClauseState() {
  return {
    enabled: [],
    values: {
      market_embargo: true,
      category_embargo: [],
      un_tax: '',
      budget_fine: '',
      army_points_limit: '',
      territory_limit: '',
      category_quantity_limit: {}
    }
  };
}

function createDefaultResolutionDraft() {
  return {
    title: '',
    description: '',
    proposerStateId: '',
    resolutionType: 'policy',
    repealsResolutionId: '',
    replacesResolutionId: '',
    targetScope: 'global',
    targetStateId: '',
    clauses: {
      restriction: createEmptyClauseState(),
      limit: createEmptyClauseState(),
      sanction: createEmptyClauseState()
    }
  };
}

function setResolutionType(draft, resolutionType) {
  if (resolutionType === 'repeal') {
    return {
      ...draft,
      resolutionType,
      replacesResolutionId: '',
      targetScope: 'global',
      targetStateId: ''
    };
  }

  if (resolutionType === 'replacement') {
    return {
      ...draft,
      resolutionType,
      repealsResolutionId: ''
    };
  }

  return {
    ...draft,
    resolutionType: 'policy',
    repealsResolutionId: '',
    replacesResolutionId: ''
  };
}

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

function buildClauseRules(kind, clauseState) {
  const rules = [];

  for (const ruleType of clauseState.enabled) {
    const editor = unRuleTypeCatalog[ruleType].editor;
    const value = clauseState.values[ruleType];

    if (editor === 'toggle') {
      rules.push({ kind, type: ruleType, category: null, amount: null });
      continue;
    }

    if (editor === 'categories') {
      for (const category of value ?? []) {
        rules.push({ kind, type: ruleType, category, amount: null });
      }
      continue;
    }

    if (editor === 'amount') {
      rules.push({ kind, type: ruleType, category: null, amount: Number(value) });
      continue;
    }

    for (const [category, categoryValue] of Object.entries(value ?? {})) {
      if (categoryValue === '' || categoryValue === null || categoryValue === undefined) {
        continue;
      }

      rules.push({ kind, type: ruleType, category, amount: Number(categoryValue) });
    }
  }

  return rules;
}

function buildResolutionRulesPayload(draft) {
  if (draft.resolutionType === 'repeal') {
    return [];
  }

  return unClauseGroups.flatMap((clauseGroup) => buildClauseRules(clauseGroup.kind, draft.clauses[clauseGroup.kind]));
}

function describeUnRule(rule) {
  const definition = unRuleTypeCatalog[rule.type];
  const categoryLabel = rule.category ? categoryLabelByValue[rule.category] ?? rule.category : '';

  if (rule.type === 'market_embargo') {
    return 'Zabranjena kupovina naoruzanja sa marketa';
  }

  if (rule.type === 'category_embargo') {
    return `Zabranjena kupovina: ${categoryLabel}`;
  }

  if (rule.type === 'un_tax') {
    return `UN taksa ${Number(rule.amount ?? 0).toLocaleString('sr-RS')}% bruto teritorijalnog prihoda po potezu`;
  }

  if (rule.type === 'budget_fine') {
    return `Novcana kazna ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} EUR po potezu`;
  }

  if (rule.type === 'army_points_limit') {
    return `Najvise ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} poena vojske`;
  }

  if (rule.type === 'territory_limit') {
    return `Najvise ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} teritorija`;
  }

  if (rule.type === 'category_quantity_limit') {
    return `${categoryLabel}: najvise ${Number(rule.amount ?? 0).toLocaleString('sr-RS')} komada`;
  }

  return definition?.label ?? rule.type;
}

export {
  buildResolutionRulesPayload,
  categoryLabelByValue,
  categoryOptions,
  createDefaultResolutionDraft,
  describeUnRule,
  setResolutionType,
  setClauseValue,
  toggleClauseType,
  unClauseGroups,
  unRuleTypeCatalog
};
