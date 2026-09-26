const ACTIVE_WEAPON_HEALTH_MULTIPLIER = 2;

function applyActiveWeaponHealthMultiplier(health) {
  const numericHealth = Number(health);

  if (!Number.isFinite(numericHealth) || numericHealth <= 0) {
    throw new Error('HELTH naoruzanja mora biti pozitivan konacan broj.');
  }

  return numericHealth * ACTIVE_WEAPON_HEALTH_MULTIPLIER;
}

export {
  ACTIVE_WEAPON_HEALTH_MULTIPLIER,
  applyActiveWeaponHealthMultiplier
};
