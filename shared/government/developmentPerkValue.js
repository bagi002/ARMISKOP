// Koliko posebna korist kompanije vrijedi gradu po potezu (REQ-SW-1727): ministar industrije i AI time biraju vrstu
// prema potrebama grada, uz prihod koji zavisi od struka inženjera. Koristi za državu (oružje) ovdje ne ulaze.
import { resolveDevelopmentCompanyIncome } from '../economy/developmentCompanyPolicy.js';
import { resolveDevelopmentPerkShare, withResearchNetwork } from '../economy/developmentPerkPolicy.js';
import { resolveCityIncome } from '../economy/employmentPolicy.js';
import { INFRASTRUCTURE_DECAY_RATE, resolveInfrastructureInvestmentCost } from '../economy/infrastructurePolicy.js';
import { DEATH_RATE_PER_TURN } from '../economy/populationPolicy.js';
import { MEDICINE_VALUE_TURNS } from '../science/branchBases.js';

const cityProduct = (city, factories) => {
  const income = resolveCityIncome(city.population, factories);
  return income.taxIncome + income.factoryIncome;
};

// Bez radnika viška automatizacija diže profit; uz nezaposlene samo smanjuje porez, pa vrijedi manje od nule.
function automationGain(city, delta, before) {
  if (delta <= 0) return 0;
  const factoriesWith = (share) => (city.factories ?? []).map((factory) => ({ ...factory, automationShare: share }));
  return cityProduct(city, factoriesWith(before + delta)) - cityProduct(city, factoriesWith(before));
}

// Korist bira među vrstama, a ne zamjenjuje posao: vrijedi najviše pola prihoda samih inženjera, da jedna vrsta ne
// preuzme sve velike gradove. Šteta (automatizacija uz nezaposlene) se računa cijela.
const PERK_VALUE_INCOME_SHARE = 0.5;
const limitPerkGain = (gain, income) => Math.min(gain, income * PERK_VALUE_INCOME_SHARE);

// before / after: kompanije grada prije i poslije koraka.
function resolveDevelopmentPerkGain(city, before, after) {
  const deltaOf = (key) => resolveDevelopmentPerkShare(key, after) - resolveDevelopmentPerkShare(key, before);
  const existing = withResearchNetwork(before);
  const upgraded = withResearchNetwork(after);
  const networkGain = existing.reduce((sum, company, index) => sum
    + resolveDevelopmentCompanyIncome({ ...company, networkShare: upgraded[index].networkShare }, city.computing)
    - resolveDevelopmentCompanyIncome(company, city.computing), 0);
  const healthDelta = deltaOf('health_care');
  const careDelta = deltaOf('infrastructure_care');
  return networkGain
    + automationGain(city, deltaOf('factory_automation'), resolveDevelopmentPerkShare('factory_automation', before))
    + (healthDelta > 0 ? healthDelta * DEATH_RATE_PER_TURN * MEDICINE_VALUE_TURNS * cityProduct(city, city.factories ?? []) : 0)
    + (careDelta > 0 ? careDelta * INFRASTRUCTURE_DECAY_RATE * (city.infrastructure ?? 0)
      * resolveInfrastructureInvestmentCost(city.infrastructure ?? 0, city.population, 1) : 0);
}

export { limitPerkGain, resolveDevelopmentPerkGain };
