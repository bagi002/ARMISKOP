import {
  ABSOLUTE_SHARE, WEAPON_STAT_KEYS, resolveProductionStats, resolveStatShare, resolveStatsAtShares
} from '../../../shared/weapons/weaponLimits.js';
import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { marketWeaponCategoryConstraints } from '../models/marketWeaponModel.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { POSITION_LEVEL_OFFSETS } from './companyConstants.js';
import { resolveRoleBias } from './weaponRoles.js';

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
const STAT_KEYS = WEAPON_STAT_KEYS;

function clampUnit(value, ceiling = 1) {
  return Math.min(ceiling, Math.max(0, Number(value) || 0));
}

function resolveProductLevel(techLevel, position = 'standard') {
  return Number(clampUnit(Number(techLevel) - (POSITION_LEVEL_OFFSETS[position] ?? POSITION_LEVEL_OFFSETS.standard)).toFixed(4));
}

// ceiling 1 drzi model u granici kategorije; poseban model za tender smije do ABSOLUTE_SHARE (REQ-SW-1485).
// Uloga i profil firme se sabiraju, najvise 0,2 od nivoa po osobini (REQ-SW-1489).
function resolveDesignShares(level, mix = 'balanced', ceiling = 1, roleBias = MIX_BIASES.balanced) {
  const bias = MIX_BIASES[mix] ?? MIX_BIASES.balanced;
  return Object.fromEntries(STAT_KEYS.map((key) => [key, clampUnit(level + Math.max(-0.2, Math.min(0.2, bias[key] + roleBias[key])), Math.min(ABSOLUTE_SHARE, ceiling))]));
}

function resolveDesignStats(category, level, mix = 'balanced', { ceiling = 1, role = null } = {}) {
  return resolveStatsAtShares(category, resolveDesignShares(level, mix, ceiling, resolveRoleBias(category, role)));
}

// Nivo postojecih statistika (prosek udela) - za rucno dodate i migrirane proizvode.
function resolveLevelFromStats(category, stats) {
  const shares = STAT_KEYS.map((key) => resolveStatShare(category, key, stats[key]));
  return Number((shares.reduce((sum, share) => sum + share, 0) / shares.length).toFixed(4));
}

// Osnovica i rad po komadu racunaju dio preko granice kategorije sa penalom (REQ-SW-1484).
function resolveBaseValue(product) {
  return resolveWeaponPrice({ category: product.category, ...resolveProductionStats(product.category, product) });
}

function resolveWorkPoints(product) {
  const stats = resolveProductionStats(product.category, product);
  return (stats.attack + stats.defense + stats.health) * (WORK_FACTORS[product.category] ?? 1);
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
    return `Nepoznata kategorija naoružanja: ${category}.`;
  }

  for (const key of STAT_KEYS) {
    const value = Number(stats[key]);
    const range = constraints[key];
    if (!Number.isFinite(value) || value < range.min || value > range.max) {
      return `${key.toUpperCase()} za ${constraints.label} mora biti između ${range.min} i ${range.max}.`;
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
