import { findDevelopmentCompanyType } from '../../../shared/economy/developmentCompanyCatalog.js';
import { DEVELOPMENT_PERKS } from '../../../shared/economy/developmentPerkPolicy.js';

// Tekst posebne koristi vrste i uslova za zaključane vrste (REQ-SW-1726).
const percent = (share) => `${Math.round(share * 100)}%`;

function describePerk(typeKey) {
  const perk = DEVELOPMENT_PERKS[findDevelopmentCompanyType(typeKey)?.perk];
  if (!perk) return null;
  const where = perk.scope === 'state' ? 'za državu' : 'u gradu';
  return `Posebno: ${perk.label.toLowerCase()}, ${percent(perk.perLevel)} po nivou, najviše ${percent(perk.cap)} ${where}. `
    + 'Važi samo dok u kompaniji rade inženjeri.';
}

// Koliko korist te vrste trenutno daje u gradu (koristi države se ne sabiraju po gradu).
function describeCityPerk(typeKey, cityPerks = []) {
  const active = cityPerks.find((perk) => perk.key === findDevelopmentCompanyType(typeKey)?.perk);
  return active ? `Sada u gradu: ${percent(active.share)} od najviše ${percent(active.cap)}.` : null;
}

const describeLock = (type) => `traži granu ${type.unlockLabel} na nivou ${type.unlock.level} (sada ${type.currentLevel})`;

export { describeCityPerk, describeLock, describePerk };
