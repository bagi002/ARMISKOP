import { resolveCurrentMonthName } from './simulationDate';

const marketWeaponCategoryOptions = [
  {
    value: 'armored_vehicles',
    label: 'Oklopna vozila',
    limits: {
      attack: { min: 15, max: 45 },
      defense: { min: 30, max: 75 },
      health: { min: 50, max: 120 },
      price: { min: 1200, max: 4800 }
    }
  },
  {
    value: 'artillery',
    label: 'Artiljerija',
    limits: {
      attack: { min: 35, max: 85 },
      defense: { min: 10, max: 35 },
      health: { min: 25, max: 70 },
      price: { min: 1800, max: 6500 }
    }
  },
  {
    value: 'tanks',
    label: 'Tenkovi',
    limits: {
      attack: { min: 45, max: 95 },
      defense: { min: 45, max: 95 },
      health: { min: 70, max: 150 },
      price: { min: 4500, max: 13000 }
    }
  },
  {
    value: 'pvo',
    label: 'PVO',
    limits: {
      attack: { min: 25, max: 65 },
      defense: { min: 30, max: 70 },
      health: { min: 30, max: 85 },
      price: { min: 2800, max: 9000 }
    }
  },
  {
    value: 'helicopters',
    label: 'Helikopteri',
    limits: {
      attack: { min: 35, max: 80 },
      defense: { min: 20, max: 50 },
      health: { min: 35, max: 95 },
      price: { min: 3500, max: 11000 }
    }
  },
  {
    value: 'aircraft',
    label: 'Avioni',
    limits: {
      attack: { min: 50, max: 110 },
      defense: { min: 25, max: 65 },
      health: { min: 30, max: 90 },
      price: { min: 7000, max: 18000 }
    }
  }
];

const marketWeaponCategoryByValue = Object.fromEntries(
  marketWeaponCategoryOptions.map((category) => [category.value, category])
);

const initialMarketSortConfig = {
  key: 'listedAt',
  direction: 'desc'
};

function createEmptyMarketWeaponDraft() {
  return {
    name: '',
    category: marketWeaponCategoryOptions[0].value,
    attack: '',
    defense: '',
    health: '',
    price: ''
  };
}

function resolveMarketSortableValue(weapon, key) {
  if (key === 'category') {
    return weapon.categoryLabel ?? weapon.category;
  }

  if (key === 'listedAt') {
    const listedYear = Number(weapon.listedYear ?? 0);
    const listedMonth = Number(weapon.listedMonth ?? 0);

    if (Number.isInteger(listedYear) && listedYear > 0 && Number.isInteger(listedMonth) && listedMonth >= 1 && listedMonth <= 12) {
      return listedYear * 100 + listedMonth;
    }

    return Date.parse(weapon.listedAt ?? '') || 0;
  }

  return weapon[key];
}

function resolvePositiveNumber(value, label) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return `${label} mora biti pozitivan broj.`;
  }

  return '';
}

function validateRange(value, min, max, label) {
  if (value < min || value > max) {
    return `${label} mora biti u opsegu ${min}-${max}.`;
  }

  return '';
}

function validateMarketWeaponDraft(draft) {
  if (!draft.name?.trim()) {
    return 'Naziv naoruzanja je obavezan.';
  }

  const selectedCategory = marketWeaponCategoryByValue[draft.category];

  if (!selectedCategory) {
    return 'Kategorija naoruzanja je obavezna.';
  }

  const fields = [
    { key: 'attack', label: 'ATK', range: selectedCategory.limits.attack },
    { key: 'defense', label: 'DEF', range: selectedCategory.limits.defense },
    { key: 'health', label: 'HELTH', range: selectedCategory.limits.health },
    { key: 'price', label: 'CENA', range: selectedCategory.limits.price }
  ];

  for (const field of fields) {
    const baseValidationError = resolvePositiveNumber(draft[field.key], field.label);

    if (baseValidationError) {
      return baseValidationError;
    }

    const rangeValidationError = validateRange(Number(draft[field.key]), field.range.min, field.range.max, field.label);

    if (rangeValidationError) {
      return `${rangeValidationError} (${selectedCategory.label})`;
    }
  }

  return '';
}

function formatMarketInGameDate(year, month) {
  const normalizedYear = Number(year);
  const normalizedMonth = Number(month);

  if (!Number.isInteger(normalizedYear) || normalizedYear <= 0) {
    return '-';
  }

  if (!Number.isInteger(normalizedMonth) || normalizedMonth < 1 || normalizedMonth > 12) {
    return String(normalizedYear);
  }

  return `${resolveCurrentMonthName(normalizedMonth)} ${normalizedYear}.`;
}

function formatMarketListedDate(listedYear, listedMonth) {
  return formatMarketInGameDate(listedYear, listedMonth);
}

function formatMarketWithdrawnDate(withdrawnYear, withdrawnMonth) {
  return formatMarketInGameDate(withdrawnYear, withdrawnMonth);
}

function resolveMarketWithdrawalReasonLabel(reason) {
  if (reason === 'manual') {
    return 'Rucno povuceno';
  }

  if (reason === 'automatic') {
    return 'Automatski povuceno';
  }

  return 'Povuceno';
}

export {
  createEmptyMarketWeaponDraft,
  formatMarketListedDate,
  formatMarketWithdrawnDate,
  initialMarketSortConfig,
  marketWeaponCategoryByValue,
  marketWeaponCategoryOptions,
  resolveMarketWithdrawalReasonLabel,
  resolveMarketSortableValue,
  validateMarketWeaponDraft
};
