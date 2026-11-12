import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { marketWeaponCategoryConstraints } from '../models/marketWeaponModel.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { POSITION_LEVEL_OFFSETS } from './companyConstants.js';

// Dizajn proizvoda: nivo L iz T i pozicije, udeli statistika oko L (+-0,2) i statistike u limitima kategorije.
const WORK_FACTORS = Object.freeze({
  small_arms: 1,
  armored_vehicles: 1, artillery: 1, tanks: 1, pvo: 1.5, helicopters: 1.5, aircraft: 1.5
});
const MIX_BIASES = Object.freeze({
  balanced: { attack: 0, defense: 0, health: 0 },
  attack: { attack: 0.15, defense: -0.05, health: -0.1 },
  defense: { attack: -0.05, defense: 0.15, health: -0.1 },
  health: { attack: -0.1, defense: -0.05, health: 0.15 }
});
const STAT_KEYS = ['attack', 'defense', 'health'];

function clampUnit(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

function resolveProductLevel(techLevel, position = 'standard') {
  return Number(clampUnit(Number(techLevel) - (POSITION_LEVEL_OFFSETS[position] ?? POSITION_LEVEL_OFFSETS.standard)).toFixed(4));
}

function resolveDesignShares(level, mix = 'balanced') {
  const bias = MIX_BIASES[mix] ?? MIX_BIASES.balanced;
  return Object.fromEntries(STAT_KEYS.map((key) => [key, clampUnit(level + Math.max(-0.2, Math.min(0.2, bias[key])))]));
}

function resolveDesignStats(category, level, mix = 'balanced') {
  const constraints = marketWeaponCategoryConstraints[category];

  if (!constraints) {
    throw new Error(`Nepoznata kategorija naoruzanja: ${category}.`);
  }

  const shares = resolveDesignShares(level, mix);
  const precision = 10 ** (constraints.statDecimals ?? 0);
  return Object.fromEntries(STAT_KEYS.map((key) => {
    const range = constraints[key];
    return [key, Math.round((range.min + shares[key] * (range.max - range.min)) * precision) / precision];
  }));
}

// Nivo postojecih statistika (prosek udela) - za rucno dodate i migrirane proizvode.
function resolveLevelFromStats(category, stats) {
  const constraints = marketWeaponCategoryConstraints[category];
  const shares = STAT_KEYS.map((key) => {
    const range = constraints[key];
    return clampUnit((Number(stats[key]) - range.min) / Math.max(1e-6, range.max - range.min));
  });
  return Number((shares.reduce((sum, share) => sum + share, 0) / shares.length).toFixed(4));
}

function resolveBaseValue(product) {
  return resolveWeaponPrice({ category: product.category, attack: product.attack, defense: product.defense, health: product.health });
}

function resolveWorkPoints(product) {
  const factor = WORK_FACTORS[product.category] ?? 1;
  return (Number(product.attack) + Number(product.defense) + Number(product.health)) * factor;
}

function resolveCombatPoints(product) {
  return resolveWeaponUnitPoints(product);
}

// Borbena moc po 1.000 jedinica cene: glavni pokazatelj vrednosti za kupca.
function resolveValueForMoney(product, price) {
  const numericPrice = Number(price);
  return numericPrice > 0 ? (resolveCombatPoints(product) * 1000) / numericPrice : 0;
}

function validateStatsWithinCategory(category, stats) {
  const constraints = marketWeaponCategoryConstraints[category];

  if (!constraints) {
    return `Nepoznata kategorija naoruzanja: ${category}.`;
  }

  for (const key of STAT_KEYS) {
    const value = Number(stats[key]);
    const range = constraints[key];
    if (!Number.isFinite(value) || value < range.min || value > range.max) {
      return `${key.toUpperCase()} za ${constraints.label} mora biti izmedju ${range.min} i ${range.max}.`;
    }
  }

  return null;
}

export {
  MIX_BIASES,
  WORK_FACTORS,
  resolveBaseValue,
  resolveCombatPoints,
  resolveDesignShares,
  resolveDesignStats,
  resolveLevelFromStats,
  resolveProductLevel,
  resolveValueForMoney,
  resolveWorkPoints,
  validateStatsWithinCategory
};
