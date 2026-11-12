import { MOVEMENT_STEPS_PER_TURN } from './unitSpeedPolicy.js';

// Jedan korak kretanja (REQ-SW-349): jedinica napreduje brzina/12 celija, ostatak se pamti. path[0] je
// trenutna celija. Zabranjena sledeca celija zaustavlja jedinicu (putanja se racuna ponovo).
function advanceUnitStep(unit, isAllowed) {
  if (!unit.path || unit.path.length < 2) return false;
  unit.progress += unit.speed / MOVEMENT_STEPS_PER_TURN;
  let moved = false;
  while (unit.progress >= 1 - 1e-9 && unit.path.length > 1) {
    const next = unit.path[1];
    if (!isAllowed(next)) {
      unit.blocked = true;
      unit.progress = 0;
      break;
    }
    unit.path.shift();
    unit.cell = next;
    unit.progress -= 1;
    moved = true;
  }
  if (unit.path.length <= 1) unit.progress = 0;
  return moved;
}

export { advanceUnitStep };
