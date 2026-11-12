import { READINESS_LABELS } from '../../../shared/weapons/armyReadinessPolicy.js';

// "Aktivno 120, Rezerva 30" za kolicine tipa naoruzanja po spremnosti.
function resolveReadinessMix(readiness = {}) {
  return Object.entries(readiness)
    .filter(([, quantity]) => quantity > 0)
    .sort((left, right) => right[1] - left[1])
    .map(([key, quantity]) => `${READINESS_LABELS[key] ?? key} ${quantity.toLocaleString('sr-RS')}`)
    .join(', ');
}

export { resolveReadinessMix };
