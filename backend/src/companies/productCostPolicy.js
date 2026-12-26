import { marketWeaponCategoryConstraints } from '../models/marketWeaponModel.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import {
  COST_RATES,
  LEARNING_CURVE,
  LINE_MAINTENANCE_RATES,
  SETUP_SHARES,
  STANDARD_MODULE_UNITS,
  STORAGE_RATE,
  SUPPORT_RATES,
  TRIAL_SERIES_SHARE
} from './companyConstants.js';
import { resolveProcessFactor } from './processPolicy.js';
import { WORK_FACTORS, resolveBaseValue, resolveWorkPoints } from './productDesignPolicy.js';

// Troskovi (plan 5.5): referentni proizvod kategorije je sredina limita statistika.
const referenceCache = new Map();

function resolveReferenceProduct(category) {
  if (referenceCache.has(category)) {
    return referenceCache.get(category);
  }

  const constraints = marketWeaponCategoryConstraints[category];

  if (!constraints) {
    throw new Error(`Nepoznata kategorija naoružanja: ${category}.`);
  }

  const stats = {
    category,
    attack: (constraints.attack.min + constraints.attack.max) / 2,
    defense: (constraints.defense.min + constraints.defense.max) / 2,
    health: (constraints.health.min + constraints.health.max) / 2
  };
  const baseValue = resolveWeaponPrice(stats);
  const workPoints = (stats.attack + stats.defense + stats.health) * (WORK_FACTORS[category] ?? 1);
  const unitCost = (COST_RATES.material + COST_RATES.labor) * baseValue;
  const moduleUnits = STANDARD_MODULE_UNITS[category];
  const quarterCost = moduleUnits * unitCost;
  const reference = {
    category,
    baseValue,
    workPoints,
    unitCost,
    moduleUnits,
    modulePoints: moduleUnits * workPoints,
    quarterCost,
    moduleInvestment: 2 * quarterCost
  };
  referenceCache.set(category, reference);
  return reference;
}

function resolveLearningFactor(cumulativeUnits, trialUnits) {
  const cumulative = Number(cumulativeUnits) || 0;
  const trial = Math.max(1, Number(trialUnits) || 1);

  if (cumulative <= trial) {
    return 1;
  }

  return Math.min(LEARNING_CURVE.maximum, 1 + LEARNING_CURVE.perDoubling * Math.log2(cumulative / trial));
}

function resolveUnitCost(product, learningFactor = 1) {
  const reference = resolveReferenceProduct(product.category);
  const baseValue = resolveBaseValue(product);
  const workPoints = resolveWorkPoints(product);
  const factor = Math.max(1, Number(learningFactor) || 1);
  const cost = COST_RATES.material * baseValue + (COST_RATES.labor * reference.baseValue * (workPoints / reference.workPoints)) / factor;
  return cost * resolveProcessFactor(product.processLevel);
}

function resolveTrialUnits(product, linePoints) {
  const workPoints = resolveWorkPoints(product);
  return Math.max(2, Math.floor((TRIAL_SERIES_SHARE * Number(linePoints || 0)) / Math.max(1, workPoints)));
}

function resolveSetupPoints(linePoints, changeKind) {
  return Number(linePoints || 0) * (SETUP_SHARES[changeKind] ?? 0);
}

function resolveSetupCost(category, setupPoints, learningFactor = 1) {
  const reference = resolveReferenceProduct(category);
  return (COST_RATES.labor * reference.baseValue * (Number(setupPoints || 0) / reference.workPoints)) / Math.max(1, learningFactor);
}

function resolveLineMaintenance(line) {
  return Number(line.investmentValue ?? line.investment_value ?? 0) * (LINE_MAINTENANCE_RATES[line.state] ?? 0);
}

function resolveStorageCost(unitCost, quantity) {
  return STORAGE_RATE * Number(unitCost || 0) * Number(quantity || 0);
}

// Podrska proizvoda se skalira stvarnom investicijom linija firme u kategoriji (najvise standardni modul).
function resolveSupportCost(category, mode, lineInvestment = null) {
  const moduleInvestment = resolveReferenceProduct(category).moduleInvestment;
  const base = Number(lineInvestment) > 0 ? Math.min(moduleInvestment, Number(lineInvestment)) : moduleInvestment * 0.25;
  return base * (SUPPORT_RATES[mode] ?? 0);
}

// Investicija za dodatne bodove rada: 2 * dodatni kvartalni kapacitet * referentni trosak.
function resolveInvestmentForPoints(category, points) {
  const reference = resolveReferenceProduct(category);
  return 2 * (Number(points || 0) / reference.workPoints) * reference.unitCost;
}

function resolveUnitsPerTurn(linePoints, product) {
  return Number(linePoints || 0) / Math.max(1, resolveWorkPoints(product));
}

export {
  resolveInvestmentForPoints,
  resolveLearningFactor,
  resolveLineMaintenance,
  resolveReferenceProduct,
  resolveSetupCost,
  resolveSetupPoints,
  resolveStorageCost,
  resolveSupportCost,
  resolveTrialUnits,
  resolveUnitCost,
  resolveUnitsPerTurn
};
