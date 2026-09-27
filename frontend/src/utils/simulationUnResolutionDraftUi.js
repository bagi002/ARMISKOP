import { createEmptyMeasureDraft, isUnMeasureType } from './simulationUnMeasureUi';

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
    warMandateWarId: '',
    warMandateSide: '',
    measure: createEmptyMeasureDraft(),
    clauses: {
      restriction: createEmptyClauseState(),
      limit: createEmptyClauseState(),
      sanction: createEmptyClauseState()
    }
  };
}

function setResolutionType(draft, resolutionType) {
  const cleared = { ...draft, resolutionType, repealsResolutionId: '', replacesResolutionId: '' };

  if (resolutionType === 'repeal') {
    return { ...cleared, repealsResolutionId: draft.repealsResolutionId, targetScope: 'global', targetStateId: '' };
  }

  if (resolutionType === 'war_mandate') {
    return { ...cleared, targetScope: 'global', targetStateId: '' };
  }

  if (isUnMeasureType(resolutionType)) {
    return { ...cleared, targetScope: 'global', targetStateId: '', measure: { ...draft.measure, warSide: '' } };
  }

  if (resolutionType === 'replacement') {
    return { ...cleared, replacesResolutionId: draft.replacesResolutionId };
  }

  return { ...cleared, resolutionType: 'policy' };
}

function isRuleFreeResolutionType(resolutionType) {
  return resolutionType === 'repeal' || resolutionType === 'war_mandate' || isUnMeasureType(resolutionType);
}

export { createDefaultResolutionDraft, isRuleFreeResolutionType, setResolutionType };
