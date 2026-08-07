import { resolvePricePerPoint, resolveWeaponPoints } from './marketWeaponMetricsUi';

const marketWeaponCategoryOptions = [
  {
    value: 'armored_vehicles',
    label: 'Oklopna vozila',
    limits: {
      attack: { min: 10, max: 40 },
      defense: { min: 12, max: 50 },
      health: { min: 16, max: 62 },
      price: { min: 1200, max: 4800 }
    },
    pricePerPoint: { min: 85, max: 105, target: 95 }
  },
  {
    value: 'artillery',
    label: 'Artiljerija',
    limits: {
      attack: { min: 25, max: 95 },
      defense: { min: 7, max: 30 },
      health: { min: 25, max: 80 },
      price: { min: 1800, max: 6500 }
    },
    pricePerPoint: { min: 85, max: 105, target: 95 }
  },
  {
    value: 'tanks',
    label: 'Tenkovi',
    limits: {
      attack: { min: 35, max: 110 },
      defense: { min: 45, max: 120 },
      health: { min: 62, max: 180 },
      price: { min: 4500, max: 13000 }
    },
    pricePerPoint: { min: 85, max: 105, target: 95 }
  },
  {
    value: 'pvo',
    label: 'PVO',
    limits: {
      attack: { min: 20, max: 85 },
      defense: { min: 35, max: 115 },
      health: { min: 34, max: 84 },
      price: { min: 2800, max: 9000 }
    },
    pricePerPoint: { min: 85, max: 105, target: 95 }
  },
  {
    value: 'helicopters',
    label: 'Helikopteri',
    limits: {
      attack: { min: 40, max: 125 },
      defense: { min: 20, max: 72 },
      health: { min: 50, max: 150 },
      price: { min: 3500, max: 11000 }
    },
    pricePerPoint: { min: 85, max: 105, target: 95 }
  },
  {
    value: 'aircraft',
    label: 'Avioni',
    limits: {
      attack: { min: 65, max: 210 },
      defense: { min: 30, max: 98 },
      health: { min: 126, max: 261 },
      price: { min: 7000, max: 18000 }
    },
    pricePerPoint: { min: 85, max: 105, target: 95 }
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

  const points = resolveWeaponPoints({
    attack: draft.attack,
    defense: draft.defense,
    health: draft.health
  });
  const pricePerPoint = resolvePricePerPoint(draft.price, points);
  const ratioRange = selectedCategory.pricePerPoint;

  if (ratioRange && (pricePerPoint < ratioRange.min || pricePerPoint > ratioRange.max)) {
    return `CENA po poenu mora biti u opsegu ${ratioRange.min}-${ratioRange.max} EUR/poen (${selectedCategory.label}). Trenutno: ${pricePerPoint.toFixed(2)} EUR/poen.`;
  }

  return '';
}

export {
  createEmptyMarketWeaponDraft,
  initialMarketSortConfig,
  marketWeaponCategoryByValue,
  marketWeaponCategoryOptions,
  resolvePricePerPoint,
  resolveWeaponPoints,
  validateMarketWeaponDraft
};
