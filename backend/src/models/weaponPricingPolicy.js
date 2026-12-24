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

function resolveModernizationQuote(weapon) {
  const after = {
    category: weapon.category,
    attack: normalizeStackMergeNumber(Number(weapon.attack) * 1.2),
    defense: normalizeStackMergeNumber(Number(weapon.defense) * 1.2),
    health: normalizeStackMergeNumber(Number(weapon.health) * 1.2)
  };
  const beforePrice = resolveWeaponPrice(weapon);
  const afterPrice = resolveWeaponPrice(after);
  return { after, beforePrice, afterPrice, unitCost: afterPrice - beforePrice };
}

// SQL is generated from the same policy, not a second copy of the coefficients.
function weaponPriceSql(prefix = '') {
  const cases = Object.entries(CATEGORY_FACTORS)
    .map(([category, factor]) => `WHEN '${category}' THEN ${factor}`).join(' ');
  return `((${prefix}attack * ${ATTACK_PRICE} + ${prefix}defense * ${DEFENSE_PRICE} + ${prefix}health * ${HEALTH_PRICE})
    * CASE ${prefix}category ${cases} ELSE NULL END)`;
}

export { resolveModernizationQuote, resolveWeaponPrice, weaponPriceSql };
