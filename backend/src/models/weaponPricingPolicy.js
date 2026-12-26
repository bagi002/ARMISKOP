import { WEAPON_STAT_KEYS, resolveModernizedStats, resolveProductionStats } from '../../../shared/weapons/weaponLimits.js';
import { normalizeStackMergeNumber } from './armyWeaponStackMergeModel.js';

// Internal balance constants: never expose these through API/UI configuration.
// Utrostruceno uz ekonomiju gradova (porez i fabrike), jer drzave imaju vise novca.
const ATTACK_PRICE = 120;
const DEFENSE_PRICE = 90;
const HEALTH_PRICE = 45;
const CATEGORY_FACTORS = Object.freeze({
  small_arms: 0.6,
  armored_vehicles: 1, artillery: 1, tanks: 1,
  pvo: 1.5, helicopters: 1.5, aircraft: 1.5
});

function resolveWeaponPrice({ category, attack, defense, health }) {
  const factor = CATEGORY_FACTORS[category];
  const stats = [attack, defense, health].map(Number);
  if (!factor || stats.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error('Neispravni parametri za obračun cijene naoružanja.');
  }
  const price = (stats[0] * ATTACK_PRICE + stats[1] * DEFENSE_PRICE + stats[2] * HEALTH_PRICE) * factor;
  if (!Number.isFinite(price)) throw new Error('Cijena naoružanja je izvan dozvoljene numeričke preciznosti.');
  return price;
}

function resolveWorkPrice({ category, ...stats }) {
  return resolveWeaponPrice({ category, ...resolveProductionStats(category, stats) });
}

// Snaga preko granice kategorije kosta isto kao u novom modelu (REQ-SW-1495), pa modernizacija starog i kupovina
// novog naoruzanja ostaju uporedive. beforePrice i afterPrice su vrijednost naoruzanja, a unitCost cijena radova.
function resolveModernizationQuote(weapon) {
  const stats = resolveModernizedStats(weapon.category, weapon);
  const after = { category: weapon.category, ...Object.fromEntries(WEAPON_STAT_KEYS.map((key) => [key, normalizeStackMergeNumber(stats[key])])) };
  const before = { category: weapon.category, attack: Number(weapon.attack), defense: Number(weapon.defense), health: Number(weapon.health) };
  return {
    after,
    beforePrice: resolveWeaponPrice(before),
    afterPrice: resolveWeaponPrice(after),
    unitCost: resolveWorkPrice(after) - resolveWorkPrice(before),
    hasGain: WEAPON_STAT_KEYS.some((key) => after[key] > before[key] * 1.001)
  };
}

// SQL is generated from the same policy, not a second copy of the coefficients.
function weaponPriceSql(prefix = '') {
  const cases = Object.entries(CATEGORY_FACTORS)
    .map(([category, factor]) => `WHEN '${category}' THEN ${factor}`).join(' ');
  return `((${prefix}attack * ${ATTACK_PRICE} + ${prefix}defense * ${DEFENSE_PRICE} + ${prefix}health * ${HEALTH_PRICE})
    * CASE ${prefix}category ${cases} ELSE NULL END)`;
}

export { resolveModernizationQuote, resolveWeaponPrice, weaponPriceSql };
