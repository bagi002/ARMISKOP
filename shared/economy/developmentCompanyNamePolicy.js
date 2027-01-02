import { nameKey } from '../naming/uniqueNames.js';
import { findDevelopmentCompanyType } from './developmentCompanyCatalog.js';

// Podrazumijevano ime razvojne kompanije: vrsta + naziv (npr. Projektni biro Iskra), bez ponavljanja u partiji.
const EPITHETS = Object.freeze([
  'Iskra', 'Zora', 'Napredak', 'Polet', 'Budućnost', 'Sokol', 'Orao', 'Kristal', 'Titan', 'Kosmos',
  'Galeb', 'Javor', 'Hrast', 'Obala', 'Zvijezda', 'Nova', 'Meridijan', 'Putokaz', 'Temelj', 'Vizija'
]);

function pickDefaultDevelopmentCompanyName(typeKey, index, usedNames = []) {
  const label = findDevelopmentCompanyType(typeKey)?.label ?? 'Razvojna kompanija';
  const used = new Set([...usedNames].map(nameKey));
  const start = Math.max(0, Math.floor(Number(index) || 0));
  for (let round = 1; ; round += 1) {
    for (let offset = 0; offset < EPITHETS.length; offset += 1) {
      const epithet = EPITHETS[(start + offset) % EPITHETS.length];
      const name = round === 1 ? `${label} ${epithet}` : `${label} ${epithet} ${round}`;
      if (!used.has(nameKey(name))) return name;
    }
  }
}

export { pickDefaultDevelopmentCompanyName };
