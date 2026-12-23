import { FORMATION_GROUP_IDS_SQL, RESERVE_GROUP_IDS_SQL } from './armyZoneSql.js';

// Indeks borbene moci jedinice naoruzanja; isti koeficijenti vaze za backend, SQL i frontend.
const WEAPON_POINT_WEIGHTS = Object.freeze({ attack: 1, defense: 0.8, health: 0.3 });
// Poeni su indeks podeljen ovim delom; manevarska snaga u borbi koristi nepodeljen indeks.
const WEAPON_POINT_DIVISOR = 3;

function resolveWeaponCombatIndex(stats) {
  const attack = Number(stats?.attack);
  const defense = Number(stats?.defense);
  const health = Number(stats?.health);

  if (!Number.isFinite(attack) || !Number.isFinite(defense) || !Number.isFinite(health)) {
    return Number.NaN;
  }

  return attack * WEAPON_POINT_WEIGHTS.attack
    + defense * WEAPON_POINT_WEIGHTS.defense
    + health * WEAPON_POINT_WEIGHTS.health;
}

function resolveWeaponUnitPoints(stats) {
  return resolveWeaponCombatIndex(stats) / WEAPON_POINT_DIVISOR;
}

function weaponPointsSql(prefix = '') {
  return `((${prefix}attack * ${WEAPON_POINT_WEIGHTS.attack} + ${prefix}defense * ${WEAPON_POINT_WEIGHTS.defense}`
    + ` + ${prefix}health * ${WEAPON_POINT_WEIGHTS.health}) / ${WEAPON_POINT_DIVISOR}.0)`;
}

// Poeni vojske (stranica drzave, statistika, UN) racunaju naoruzanje jedinica; Rezerva (podrazumijevana grupa
// bez ljudstva) ulazi sa ovom tezinom (REQ-SW-464). prefix je alias tabele simulation_army_weapon_stacks.
const RESERVE_POINTS_WEIGHT = 0;
// Rezervni sastav ne ide u bitke odmah (aktivacija 2 poteza), pa vrijedi dio poena (REQ-SW-487).
const FORMATION_POINTS_WEIGHT = 0.6;

function resolveArmyZonePointsWeight(zone) {
  if (zone === 'reserve') return RESERVE_POINTS_WEIGHT;
  if (zone === 'formation') return FORMATION_POINTS_WEIGHT;
  return 1;
}

function armyPointsSql(prefix = '') {
  return `(${weaponPointsSql(prefix)} * (CASE`
    + ` WHEN ${prefix}group_id IN (${RESERVE_GROUP_IDS_SQL}) THEN ${RESERVE_POINTS_WEIGHT}`
    + ` WHEN ${prefix}group_id IN (${FORMATION_GROUP_IDS_SQL}) THEN ${FORMATION_POINTS_WEIGHT} ELSE 1 END))`;
}

export {
  FORMATION_POINTS_WEIGHT, RESERVE_POINTS_WEIGHT, WEAPON_POINT_DIVISOR, WEAPON_POINT_WEIGHTS, armyPointsSql,
  resolveArmyZonePointsWeight, resolveWeaponCombatIndex, resolveWeaponUnitPoints, weaponPointsSql
};
