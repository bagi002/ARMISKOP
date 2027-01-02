// Struke kojih fali na slobodnim mjestima (REQ-SW-1627); usmjerenje prati ministar prosvjete.
import { PROFESSION_KEYS } from '../education/engineerTraits.js';
import { UNIVERSITY_PROFESSION_WEIGHT_MAX } from '../education/universityProfessionWeights.js';

// free: { struka: slobodna mjesta }, waiting: { struka: inženjeri bez posla }. Struka bez manjka dobija 1, a
// najtraženija 10. null = ničega ne fali, pa usmjerenje ostaje kakvo jeste.
function resolveNeededProfessionWeights({ free = {}, waiting = {} } = {}) {
  const missing = Object.fromEntries(PROFESSION_KEYS.map((key) => [key, Math.max(0, (free[key] ?? 0) - (waiting[key] ?? 0))]));
  const most = Math.max(...Object.values(missing));
  if (most <= 0) return null;
  return Object.fromEntries(PROFESSION_KEYS.map((key) => [key,
    1 + Math.round(((UNIVERSITY_PROFESSION_WEIGHT_MAX - 1) * missing[key]) / most)]));
}

export { resolveNeededProfessionWeights };
