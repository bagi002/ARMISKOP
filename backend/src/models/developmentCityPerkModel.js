// Koristi razvojnih kompanija koje važe u jednom gradu (REQ-SW-1721, REQ-SW-1722). U okupiranom gradu kompanije ne rade.
import {
  DEVELOPMENT_PERKS, combineDevelopmentSaving, resolveDevelopmentPerkShare
} from '../../../shared/economy/index.js';

const workingCompanies = (companies, occupation) => (occupation?.isOccupied ? [] : companies ?? []);

// Za prikaz grada: samo koristi koje trenutno djeluju.
function resolveCityPerks(companies, occupation) {
  return Object.entries(DEVELOPMENT_PERKS).filter(([, perk]) => perk.scope === 'city').flatMap(([key, perk]) => {
    const share = resolveDevelopmentPerkShare(key, workingCompanies(companies, occupation));
    return share > 0 ? [{ key, label: perk.label, share, cap: perk.cap }] : [];
  });
}

function resolveInfrastructureDecayFactor(companies, occupation) {
  const share = resolveDevelopmentPerkShare('infrastructure_care', workingCompanies(companies, occupation));
  return combineDevelopmentSaving('infrastructure_care', 1, share);
}

function resolveMortalityFactor(technologyFactor = 1, companies, occupation) {
  const share = resolveDevelopmentPerkShare('health_care', workingCompanies(companies, occupation));
  return combineDevelopmentSaving('health_care', technologyFactor, share);
}

export { resolveCityPerks, resolveInfrastructureDecayFactor, resolveMortalityFactor };
