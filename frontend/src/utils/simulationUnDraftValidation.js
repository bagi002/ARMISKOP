import { unClauseGroups, unRuleTypeCatalog } from './simulationUnRuleCatalogUi';
import { isUnMeasureType, validateMeasureDraft } from './simulationUnMeasureUi';

function validateAmountValue(value, definition, label) {
  if (value === '' || value === null || value === undefined) {
    return `Unesi vrednost za meru "${label}".`;
  }

  const normalizedValue = Number(value);

  if (!Number.isFinite(normalizedValue)) {
    return `Vrednost mere "${label}" mora biti broj.`;
  }

  if (definition.minAmount !== undefined && normalizedValue < definition.minAmount) {
    return `Vrednost mere "${label}" ne sme biti manja od ${definition.minAmount}.`;
  }

  if (definition.maxAmount !== undefined && normalizedValue > definition.maxAmount) {
    return `Vrednost mere "${label}" ne sme biti veca od ${definition.maxAmount}.`;
  }

  return '';
}

function validateClauseValue(ruleType, value) {
  const definition = unRuleTypeCatalog[ruleType];

  if (definition.editor === 'toggle') {
    return '';
  }

  if (definition.editor === 'categories') {
    return (value ?? []).length > 0 ? '' : `Izaberi bar jednu kategoriju za meru "${definition.label}".`;
  }

  if (definition.editor === 'amount') {
    return validateAmountValue(value, definition, definition.label);
  }

  const categoryEntries = Object.entries(value ?? {}).filter(
    ([, categoryValue]) => categoryValue !== '' && categoryValue !== null && categoryValue !== undefined
  );

  if (categoryEntries.length === 0) {
    return `Unesi maksimum za bar jednu kategoriju u meri "${definition.label}".`;
  }

  for (const [, categoryValue] of categoryEntries) {
    const categoryError = validateAmountValue(categoryValue, definition, definition.label);

    if (categoryError) {
      return categoryError;
    }
  }

  return '';
}

function validateResolutionDraft(draft) {
  if (!draft.title?.trim()) {
    return 'Naziv rezolucije je obavezan.';
  }

  if (!draft.proposerStateId) {
    return 'Predlagac rezolucije je obavezan.';
  }

  if (!draft.description?.trim()) {
    return 'Obrazlozenje rezolucije je obavezno.';
  }

  if (draft.resolutionType === 'repeal') {
    return draft.repealsResolutionId ? '' : 'Izaberi vazecu rezoluciju koja se ukida.';
  }

  if (isUnMeasureType(draft.resolutionType)) {
    return validateMeasureDraft(draft.resolutionType, draft.measure);
  }

  if (draft.resolutionType === 'war_mandate') {
    if (!draft.warMandateWarId) {
      return 'Izaberi aktivan rat za mandat UN vojske.';
    }

    return draft.warMandateSide ? '' : 'Izaberi stranu rata koju UN vojske podrzavaju.';
  }

  if (draft.resolutionType === 'replacement' && !draft.replacesResolutionId) {
    return 'Izaberi vazecu rezoluciju koja se menja.';
  }

  if (draft.targetScope === 'state' && !draft.targetStateId) {
    return 'Ciljna clanica je obavezna za rezoluciju usmerenu na jednu clanicu.';
  }

  let enabledClauseCount = 0;

  for (const clauseGroup of unClauseGroups) {
    const clauseState = draft.clauses[clauseGroup.kind];
    enabledClauseCount += clauseState.enabled.length;

    for (const ruleType of clauseState.enabled) {
      const clauseError = validateClauseValue(ruleType, clauseState.values[ruleType]);

      if (clauseError) {
        return clauseError;
      }
    }
  }

  if (enabledClauseCount === 0) {
    return 'Rezolucija mora sadrzati bar jednu meru.';
  }

  if (draft.clauses.sanction.enabled.length > 0 && draft.clauses.limit.enabled.length === 0) {
    return 'Sankcije se mogu definisati samo uz bar jednu obavezu clanice.';
  }

  return '';
}

export { validateClauseValue, validateResolutionDraft };
