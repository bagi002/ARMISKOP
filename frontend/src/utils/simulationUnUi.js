import {
  categoryLabelByValue,
  categoryOptions,
  formatUnConditionSummary,
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  formatUnRestrictionSummary,
  resolveUnEntityTypeLabel,
  resolveUnMajorityVoteThreshold,
  resolveUnMembershipStatusLabel,
  resolveUnResolutionStatusLabel
} from './simulationUnPresentationUi';

const unConditionOptions = [
  { value: 'army_points_max', label: 'Maksimalna snaga vojske (poeni)' },
  { value: 'category_quantity_max', label: 'Maksimalan broj naoruzanja po kategoriji' },
  { value: 'territory_max', label: 'Maksimalna teritorija drzave' }
];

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

function hasAnyRestrictions(restrictions) {
  const blockedCategories = Array.isArray(restrictions?.blockedCategories) ? restrictions.blockedCategories : [];

  return (
    Boolean(restrictions?.marketPurchaseBan) ||
    blockedCategories.length > 0 ||
    restrictions?.unTaxPercent === 0 ||
    restrictions?.unTaxPercent === '0' ||
    (restrictions?.unTaxPercent !== '' && restrictions?.unTaxPercent !== null && restrictions?.unTaxPercent !== undefined)
  );
}

function validateUnTaxPercent(value, errorLabel) {
  if (value === '' || value === null || value === undefined) {
    return '';
  }

  const normalized = Number(value);

  if (!Number.isFinite(normalized) || normalized < 0 || normalized > 100) {
    return `${errorLabel} mora biti broj izmedju 0 i 100.`;
  }

  return '';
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
    return 'Ciljna clanica je obavezna za rezoluciju specificnu za jednu clanicu.';
  }

  if (!hasAnyRestrictions(draft.baseRestrictions)) {
    return 'Rezolucija mora imati makar jedno osnovno ogranicenje.';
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

    if (!hasAnyRestrictions(draft.conditionalRestrictions)) {
      return 'Ako je uslov definisan, potrebno je bar jedno dodatno ogranicenje.';
    }
  }

  const baseTaxError = validateUnTaxPercent(draft.baseRestrictions?.unTaxPercent, 'Osnovni UN procenat');

  if (baseTaxError) {
    return baseTaxError;
  }

  const conditionalTaxError = validateUnTaxPercent(draft.conditionalRestrictions?.unTaxPercent, 'Dodatni UN procenat');

  if (conditionalTaxError) {
    return conditionalTaxError;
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

function validateUnImfLoanDraft(draft) {
  if (!draft.toStateId) {
    return 'Ciljna clanica za MMF kredit je obavezna.';
  }

  if (!draft.resolutionId) {
    return 'Usvojena rezolucija za MMF kredit je obavezna.';
  }

  const principalAmount = Number(draft.principalAmount);

  if (!Number.isFinite(principalAmount) || principalAmount <= 0) {
    return 'Glavnica MMF kredita mora biti pozitivan broj.';
  }

  const interestPercent = Number(draft.interestPercent);

  if (!Number.isFinite(interestPercent) || interestPercent < 0) {
    return 'Kamatna stopa MMF kredita mora biti broj veci ili jednak 0.';
  }

  const installmentCount = Number(draft.installmentCount);

  if (!Number.isInteger(installmentCount) || installmentCount <= 0) {
    return 'Broj rata MMF kredita mora biti pozitivan ceo broj.';
  }

  return '';
}

export {
  categoryLabelByValue,
  categoryOptions,
  createDefaultResolutionDraft,
  createDefaultRestrictionDraft,
  formatUnConditionSummary,
  formatUnEntityOptionLabel,
  formatUnInGameDate,
  formatUnRestrictionSummary,
  resolveUnEntityTypeLabel,
  resolveUnMajorityVoteThreshold,
  resolveUnMembershipStatusLabel,
  resolveUnResolutionStatusLabel,
  unConditionOptions,
  validateResolutionDraft,
  validateUnArmyDraft,
  validateUnImfLoanDraft,
  validateUnTransferDraft
};
