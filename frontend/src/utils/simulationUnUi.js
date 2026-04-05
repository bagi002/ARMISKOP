import { resolveCurrentMonthName } from './simulationDate';

const unConditionOptions = [
  { value: 'army_points_max', label: 'Maksimalna snaga vojske (poeni)' },
  { value: 'category_quantity_max', label: 'Maksimalan broj naoruzanja po kategoriji' },
  { value: 'territory_max', label: 'Maksimalna teritorija drzave' }
];

const categoryLabelByValue = {
  armored_vehicles: 'Oklopna vozila',
  artillery: 'Artiljerija',
  tanks: 'Tenkovi',
  pvo: 'PVO',
  helicopters: 'Helikopteri',
  aircraft: 'Avioni'
};

const categoryOptions = Object.entries(categoryLabelByValue).map(([value, label]) => ({ value, label }));

function createDefaultRestrictionDraft() {
  return {
    marketPurchaseBan: false,
    blockedCategories: [],
    unTaxPercent: ''
  };
}

function createDefaultResolutionDraft() {
  return {
    title: '',
    description: '',
    proposerStateId: '',
    targetScope: 'global',
    targetStateId: '',
    baseRestrictions: createDefaultRestrictionDraft(),
    condition: {
      type: '',
      category: '',
      threshold: ''
    },
    conditionalRestrictions: createDefaultRestrictionDraft()
  };
}

function formatUnInGameDate(year, month) {
  const normalizedYear = Number(year);
  const normalizedMonth = Number(month);

  if (!Number.isInteger(normalizedYear) || normalizedYear <= 0) {
    return '-';
  }

  if (!Number.isInteger(normalizedMonth) || normalizedMonth < 1 || normalizedMonth > 12) {
    return `${normalizedYear}.`;
  }

  return `${resolveCurrentMonthName(normalizedMonth)} ${normalizedYear}.`;
}

function validateResolutionDraft(draft) {
  if (!draft.title?.trim()) {
    return 'Naziv rezolucije je obavezan.';
  }

  if (!draft.description?.trim()) {
    return 'Opis rezolucije je obavezan.';
  }

  if (!draft.proposerStateId) {
    return 'Predlagac rezolucije je obavezan.';
  }

  if (draft.targetScope === 'state' && !draft.targetStateId) {
    return 'Ciljna drzava je obavezna za state-target rezoluciju.';
  }

  const conditionType = draft.condition?.type ?? '';
  const conditionThresholdValue = draft.condition?.threshold;

  if (conditionType) {
    const threshold = Number(conditionThresholdValue);

    if (!Number.isFinite(threshold) || threshold < 0) {
      return 'Prag uslova mora biti broj veci ili jednak 0.';
    }

    if (conditionType === 'category_quantity_max' && !draft.condition?.category) {
      return 'Za uslov po kategoriji mora biti izabrana kategorija.';
    }
  }

  const baseTaxPercent = draft.baseRestrictions?.unTaxPercent;
  const conditionalTaxPercent = draft.conditionalRestrictions?.unTaxPercent;

  if (baseTaxPercent !== '' && baseTaxPercent !== null && baseTaxPercent !== undefined) {
    const normalizedBaseTax = Number(baseTaxPercent);

    if (!Number.isFinite(normalizedBaseTax) || normalizedBaseTax < 0 || normalizedBaseTax > 100) {
      return 'Osnovni UN procenat mora biti broj izmedju 0 i 100.';
    }
  }

  if (conditionType && conditionalTaxPercent !== '' && conditionalTaxPercent !== null && conditionalTaxPercent !== undefined) {
    const normalizedConditionalTax = Number(conditionalTaxPercent);

    if (!Number.isFinite(normalizedConditionalTax) || normalizedConditionalTax < 0 || normalizedConditionalTax > 100) {
      return 'Dodatni UN procenat mora biti broj izmedju 0 i 100.';
    }
  }

  return '';
}

function validateUnTransferDraft(draft) {
  if (!draft.fromStateId) {
    return 'Clanica koja salje transfer je obavezna.';
  }

  const amount = Number(draft.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Iznos transfera mora biti pozitivan broj.';
  }

  return '';
}

function validateUnArmyDraft(draft) {
  if (!draft.name?.trim()) {
    return 'Naziv UN vojske je obavezan.';
  }

  return '';
}

function resolveUnEntityTypeLabel(isConfederation) {
  return Boolean(isConfederation) ? 'Konfederacija' : 'Drzava';
}

function formatUnEntityOptionLabel(entity) {
  const stateName = String(entity?.stateName ?? '').trim();

  if (!stateName) {
    return '';
  }

  return `${stateName} (${resolveUnEntityTypeLabel(entity?.isConfederation)})`;
}

export {
  categoryLabelByValue,
  categoryOptions,
  createDefaultResolutionDraft,
  createDefaultRestrictionDraft,
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  resolveUnEntityTypeLabel,
  unConditionOptions,
  validateResolutionDraft,
  validateUnArmyDraft,
  validateUnTransferDraft
};
