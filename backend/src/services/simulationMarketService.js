import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import {
  marketWeaponCategoryConstraints,
  resolveCategoryConstraints
} from '../models/marketWeaponModel.js';

function resolvePositiveNumber(payload, keys, label) {
  for (const key of keys) {
    if (payload[key] !== undefined) {
      const numericValue = Number(payload[key]);

      if (!Number.isFinite(numericValue) || numericValue <= 0) {
        throw new Error(`${label} mora biti pozitivan broj.`);
      }

      return numericValue;
    }
  }

  throw new Error(`${label} je obavezan.`);
}

function validateCategoryRange(value, range, fieldLabel, categoryLabel) {
  if (value < range.min || value > range.max) {
    throw new Error(`${fieldLabel} za kategoriju "${categoryLabel}" mora biti u opsegu ${range.min}-${range.max}.`);
  }
}

function normalizeWeaponPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci naoružanja su neispravni.');
  }

  const normalizedName = payload.name?.trim();

  if (!normalizedName) {
    throw new Error('Naziv naoružanja je obavezan.');
  }

  if (!payload.category || typeof payload.category !== 'string') {
    throw new Error('Kategorija naoružanja je obavezna.');
  }

  const category = payload.category.trim();
  const categoryConstraints = resolveCategoryConstraints(category);

  if (!categoryConstraints) {
    const allowedCategories = Object.values(marketWeaponCategoryConstraints)
      .map((entry) => entry.label)
      .join(', ');

    throw new Error(`Nepostojeća kategorija naoružanja. Dozvoljene kategorije su: ${allowedCategories}.`);
  }

  const attack = resolvePositiveNumber(payload, ['attack', 'atk'], 'ATK');
  const defense = resolvePositiveNumber(payload, ['defense', 'def'], 'DEF');
  const health = resolvePositiveNumber(payload, ['health', 'helth'], 'HELTH');
  const price = resolveWeaponPrice({ category, attack, defense, health });

  validateCategoryRange(attack, categoryConstraints.attack, 'ATK', categoryConstraints.label);
  validateCategoryRange(defense, categoryConstraints.defense, 'DEF', categoryConstraints.label);
  validateCategoryRange(health, categoryConstraints.health, 'HELTH', categoryConstraints.label);

  return {
    name: normalizedName,
    category,
    attack,
    defense,
    health,
    price,
    soldCopies: 0
  };
}

function previewMarketWeaponPrice(payload) {
  const { price } = normalizeWeaponPayload({ ...payload, name: 'Procjena' });
  return { price };
}

export { previewMarketWeaponPrice };
