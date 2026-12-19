import { unClauseGroups, unRuleTypeCatalog } from './simulationUnRuleCatalogUi';
import { validateMeasureDraft } from './simulationUnMeasureUi';

function validateAmountValue(value, definition, label) {
  if (value === '' || value === null || value === undefined) {
    return `Unesi vrijednost za mjeru "${label}".`;
  }

  const normalizedValue = Number(value);

  if (!Number.isFinite(normalizedValue)) {
    return `Vrijednost mjere "${label}" mora biti broj.`;
  }

  if (definition.minAmount !== undefined && normalizedValue < definition.minAmount) {
    return `Vrijednost mjere "${label}" ne smije biti manja od ${definition.minAmount}.`;
  }

  if (definition.maxAmount !== undefined && normalizedValue > definition.maxAmount) {
    return `Vrijednost mjere "${label}" ne smije biti veća od ${definition.maxAmount}.`;
  }

  return '';
}

function validateClauseValue(ruleType, value) {
  const definition = unRuleTypeCatalog[ruleType];

  if (definition.editor === 'toggle') {
    return '';
  }

  if (definition.editor === 'categories') {
    return (value ?? []).length > 0 ? '' : `Izaberi bar jednu kategoriju za mjeru "${definition.label}".`;
  }

  if (definition.editor === 'amount') {
    return validateAmountValue(value, definition, definition.label);
  }

  const categoryEntries = Object.entries(value ?? {}).filter(
    ([, categoryValue]) => categoryValue !== '' && categoryValue !== null && categoryValue !== undefined
  );

  if (categoryEntries.length === 0) {
    return `Unesi maksimum za bar jednu kategoriju u mjeri "${definition.label}".`;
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
    return 'Predlagač rezolucije je obavezan.';
  }

  if (!draft.description?.trim()) {
    return 'Obrazloženje rezolucije je obavezno.';
  }

  if (draft.resolutionKind !== 'new' && draft.supersedesResolutionIds.length === 0) {
    return draft.resolutionKind === 'repeal' ? 'Izaberi bar jednu rezoluciju koja se ukida.' : 'Izaberi bar jednu rezoluciju koja se mijenja.';
  }

  if (draft.resolutionKind === 'repeal') {
    return '';
  }

  return validateProvisions(draft);
}

// Odredbe: trajna pravila, mere sa parametrima i mandat UN vojske; potrebna je bar jedna (REQ-SW-203).
function validateProvisions(draft) {
  for (const measure of draft.measures) {
    const measureError = validateMeasureDraft(measure);
    if (measureError) return measureError;
  }

  if (draft.warMandate.enabled) {
    if (!draft.warMandate.warId) return 'Izaberi aktivan rat za mandat UN vojske.';
    if (!draft.warMandate.side) return 'Izaberi stranu rata koju UN vojske podržavaju.';
  }

  if (draft.peacekeepingMission?.enabled) {
    const turns = Number(draft.peacekeepingMission.durationTurns);
    if (!Number.isInteger(turns) || turns < 1 || turns > 60) {
      return 'Trajanje mirovne misije mora biti cio broj od 1 do 60 poteza.';
    }
  }

  const ruleError = validateRuleClauses(draft);
  if (ruleError) return ruleError;

  const ruleCount = unClauseGroups.reduce((sum, clauseGroup) => sum + draft.clauses[clauseGroup.kind].enabled.length, 0);
  const provisionCount = ruleCount + draft.measures.length + (draft.warMandate.enabled ? 1 : 0)
    + (draft.peacekeepingMission?.enabled ? 1 : 0) + (draft.imfLoanIds?.length ?? 0);
  if (provisionCount === 0) {
    return 'Rezolucija mora sadržati bar jednu odredbu: pravilo, mjeru, mandat, mirovnu misiju ili MMF kredit.';
  }

  return '';
}

function validateRuleTarget(kind, ruleType, target) {
  if (kind === 'sanction' || target?.scope !== 'states' || target.stateIds.length > 0) {
    return '';
  }
  return `${unRuleTypeCatalog[ruleType].label}: izaberi bar jednu članicu na koju se pravilo odnosi.`;
}

function validateRuleClauses(draft) {
  for (const clauseGroup of unClauseGroups) {
    const clauseState = draft.clauses[clauseGroup.kind];

    for (const ruleType of clauseState.enabled) {
      const clauseError = validateClauseValue(ruleType, clauseState.values[ruleType])
        || validateRuleTarget(clauseGroup.kind, ruleType, clauseState.targets?.[ruleType]);

      if (clauseError) {
        return clauseError;
      }
    }
  }

  if (draft.clauses.sanction.enabled.length > 0 && draft.clauses.limit.enabled.length === 0) {
    return 'Sankcije se mogu definisati samo uz bar jednu obavezu članice.';
  }

  return '';
}

export { validateClauseValue, validateResolutionDraft };
