import { WEAPON_LIMIT_CATEGORIES, effectiveWeaponLimits } from './weaponLimitPolicy.js';
import { raisesForeignAutonomy } from './foreignAutonomyPolicy.js';

// Da li clanica novim pravilima dobija vise prava nego sto ima (REQ-SW-745); isti racun koriste ishod na serveru
// i najava odnosa u kontraponudi (REQ-SW-1501).
function expandsRights(before, after) {
  if (after.unAllowed && !before.unAllowed) return true;
  if (raisesForeignAutonomy(after.foreignAutonomy, before.foreignAutonomy)) return true;
  if (!after.armyAllowed) return false;
  if (!before.armyAllowed || (after.armyLimit ?? Infinity) > (before.armyLimit ?? Infinity)) return true;
  const oldLimits = effectiveWeaponLimits(before);
  const newLimits = effectiveWeaponLimits(after);
  return WEAPON_LIMIT_CATEGORIES.some(({ category }) =>
    (newLimits?.[category] ?? Infinity) > (oldLimits?.[category] ?? Infinity));
}

export { expandsRights };
