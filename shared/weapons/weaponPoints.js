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

export { WEAPON_POINT_DIVISOR, WEAPON_POINT_WEIGHTS, resolveWeaponCombatIndex, resolveWeaponUnitPoints, weaponPointsSql };
