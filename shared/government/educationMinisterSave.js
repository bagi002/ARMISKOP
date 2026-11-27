import { resolveUniversityBuildCost } from '../education/universityPolicy.js';

// Rezervacija kase za "Novi univerzitet" (REQ-SW-727): kada cilj fali samo novac,
// ministar ne trosi ostatak na druge ciljeve ni na fazu viska (osim cuvanja nivoa).

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

function pickNewUniversityCities(plan, goal) {
  return plan.cities
    .filter((entry) => !entry.isOccupied && entry.universities.length === 0
      && entry.population >= goal.threshold)
    .sort((left, right) => right.population - left.population);
}

function resolveUniversitySavePreview(plan, directive) {
  const goal = directive.goals.find((entry) => entry.key === 'new_university' && entry.enabled);
  if (!goal) return null;
  const cities = pickNewUniversityCities(plan, goal);
  if (cities.length === 0) return null;
  return { goal, target: cities[0], cost: resolveUniversityBuildCost(0) };
}

function markUniversitySave(plan, city, cost) {
  plan.saveForUniversity = {
    cityId: city.id,
    cityName: city.name,
    cost,
    have: plan.remaining
  };
  plan.skip(
    'new_university',
    `Stedi za univerzitet u gradu ${city.name}: imamo ${eur(plan.remaining)} od ${eur(cost)} EUR`
  );
}

export {
  eur,
  markUniversitySave,
  pickNewUniversityCities,
  resolveUniversityBuildCost,
  resolveUniversitySavePreview
};
