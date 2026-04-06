import {
  marketWeaponCategoryConstraints,
  resolveCategoryConstraints,
  resolvePricePerPoint,
  resolveWeaponPoints
} from '../models/marketWeaponModel.js';
import { createSimulationMarketWeapon, withdrawSimulationMarketWeapon } from '../repositories/simulationMarketRepository.js';

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan ceo broj.`);
  }

  return parsed;
}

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

function validateCategoryPricePerPoint(attack, defense, health, price, categoryConstraints) {
  const points = resolveWeaponPoints(attack, defense, health);
  const pricePerPoint = resolvePricePerPoint(price, points);
  const ratioRange = categoryConstraints.pricePerPoint;

  if (!ratioRange) {
    return;
  }

  if (pricePerPoint < ratioRange.min || pricePerPoint > ratioRange.max) {
    const roundedRatio = Number(pricePerPoint.toFixed(2));
    throw new Error(
      `CENA po poenu za kategoriju "${categoryConstraints.label}" mora biti u opsegu ${ratioRange.min}-${ratioRange.max} EUR/poen (trenutno: ${roundedRatio} EUR/poen).`
    );
  }
}

function normalizeWeaponPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci naoruzanja su neispravni.');
  }

  const normalizedName = payload.name?.trim();

  if (!normalizedName) {
    throw new Error('Naziv naoruzanja je obavezan.');
  }

  if (!payload.category || typeof payload.category !== 'string') {
    throw new Error('Kategorija naoruzanja je obavezna.');
  }

  const category = payload.category.trim();
  const categoryConstraints = resolveCategoryConstraints(category);

  if (!categoryConstraints) {
    const allowedCategories = Object.values(marketWeaponCategoryConstraints)
      .map((entry) => entry.label)
      .join(', ');

    throw new Error(`Nepostojeca kategorija naoruzanja. Dozvoljene kategorije su: ${allowedCategories}.`);
  }

  const attack = resolvePositiveNumber(payload, ['attack', 'atk'], 'ATK');
  const defense = resolvePositiveNumber(payload, ['defense', 'def'], 'DEF');
  const health = resolvePositiveNumber(payload, ['health', 'helth'], 'HELTH');
  const price = resolvePositiveNumber(payload, ['price', 'cena'], 'CENA');

  validateCategoryRange(attack, categoryConstraints.attack, 'ATK', categoryConstraints.label);
  validateCategoryRange(defense, categoryConstraints.defense, 'DEF', categoryConstraints.label);
  validateCategoryRange(health, categoryConstraints.health, 'HELTH', categoryConstraints.label);
  validateCategoryRange(price, categoryConstraints.price, 'CENA', categoryConstraints.label);
  validateCategoryPricePerPoint(attack, defense, health, price, categoryConstraints);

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

async function createSimulationMarketWeaponRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const normalizedPayload = normalizeWeaponPayload(payload);
  return createSimulationMarketWeapon(simulationId, normalizedPayload);
}

async function withdrawSimulationMarketWeaponRecord(simulationIdValue, marketWeaponIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const marketWeaponId = parsePositiveInteger(marketWeaponIdValue, 'ID naoruzanja na marketu');
  return withdrawSimulationMarketWeapon(simulationId, marketWeaponId, 'manual');
}

export { createSimulationMarketWeaponRecord, withdrawSimulationMarketWeaponRecord };
