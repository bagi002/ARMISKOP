import { resolveUniversityBuildCost } from '../education/universityPolicy.js';

// Rezervacija kase za "Novi univerzitet" (REQ-SW-727): kada cilj fali samo novac,
// ministar ne trosi ostatak na druge ciljeve ni na fazu viska (osim cuvanja nivoa).

const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;

// Drzave u obuhvatu plana (drzava i clanice KF) koje nemaju nijedan univerzitet (REQ-SW-715 / Issue #25).
function statesWithoutUniversity(plan) {
  const withUniversity = new Set(plan.cities
    .filter((entry) => !entry.isOccupied && entry.universities.length > 0).map((entry) => entry.stateId));
  return new Set(plan.cities.map((entry) => entry.stateId).filter((stateId) => !withUniversity.has(stateId)));
}

// Kandidati za "Novi univerzitet": najveci slobodan grad svake drzave/clanice bez ijednog univerziteta
// (i ispod praga stanovnistva), zatim gradovi od praga navise. Isto pravilo vazi i za saveznog ministra:
// on smije sagraditi prvi univerzitet clanice koja ga nema (Issue #25).
function pickNewUniversityCities(plan, goal) {
  const free = plan.cities
    .filter((entry) => !entry.isOccupied && entry.universities.length === 0)
    .sort((left, right) => right.population - left.population);
  const without = statesWithoutUniversity(plan);
  const firsts = [];
  const seen = new Set();
  free.forEach((entry) => {
    if (!without.has(entry.stateId) || seen.has(entry.stateId)) return;
    seen.add(entry.stateId);
    firsts.push(entry);
  });
  const sized = free.filter((entry) => entry.population >= goal.threshold && !firsts.includes(entry));
  return [...firsts, ...sized];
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
