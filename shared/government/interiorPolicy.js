// Odluke ministra unutrasnjih poslova (REQ-SW-430..432): ciste funkcije.
const OCCUPIED_RULES = Object.freeze({
  priority: 'Prvo ovdje',
  normal: 'Normalno',
  excluded: 'Nikad'
});

// atWar: drzava je u ratu sa zvanicnim vlasnikom grada (grad se moze izgubiti).
function classifyOccupiedCity({ sharePercent, atWar }, params) {
  if (atWar) return { rule: 'excluded', reason: 'rat sa zvaničnim vlasnikom' };
  if (sharePercent < params.excludeSharePercent) return { rule: 'excluded', reason: `naša nacionalnost ${Math.round(sharePercent)}%` };
  if (sharePercent >= params.prioritySharePercent) return { rule: 'priority', reason: `naša nacionalnost ${Math.round(sharePercent)}%` };
  return { rule: 'normal', reason: `naša nacionalnost ${Math.round(sharePercent)}%` };
}

function sameIds(left, right) {
  return left.length === right.length && left.every((id) => right.includes(id));
}

// Ministar upravlja samo okupiranim gradovima (managedIds); ostali gradovi u listama mandata ostaju.
// Vraca null kada se mandat ne mijenja.
function applyOccupiedRules(directive, managedIds, rules) {
  const managed = new Set(managedIds);
  const keep = (ids) => (ids ?? []).filter((id) => !managed.has(id));
  const priorityCityIds = [...keep(directive.priorityCityIds), ...rules.filter((entry) => entry.rule === 'priority').map((entry) => entry.cityId)];
  const excludedCityIds = [...keep(directive.excludedCityIds), ...rules.filter((entry) => entry.rule === 'excluded').map((entry) => entry.cityId)];
  const unchanged = directive.skipOccupied === false
    && sameIds(priorityCityIds, directive.priorityCityIds ?? [])
    && sameIds(excludedCityIds, directive.excludedCityIds ?? []);
  return unchanged ? null : { ...directive, skipOccupied: false, priorityCityIds, excludedCityIds };
}

// Mlada drzava je najranjivija: prvih 8 poteza od proglasenja nezavisnosti dovoljna je i mala gerila (REQ-SW-762).
const NEW_STATE_TURNS = 8;
const NEW_STATE_STRENGTH_PERCENT = 10;

// newlyIndependent: Set drzava koje su nedavno proglasile nezavisnost.
// targets: [{ stateId, name, cities: [{ population }] }]; pointsOf(stateId) vojni poeni; atWar: Set drzava u ratu.
function pickUprisingTarget(targets, { ourPoints, pointsOf, atWar, newlyIndependent = new Set() }, params) {
  const skipped = [];
  const ranked = [];
  targets.forEach((target) => {
    if (target.cities.length < params.minCities) {
      skipped.push(`${target.name}: ${target.cities.length} grad(a) iznad praga (treba ${params.minCities}).`);
      return;
    }
    const theirPoints = pointsOf(target.stateId);
    const ratio = theirPoints > 0 ? (ourPoints / theirPoints) * 100 : Infinity;
    const distracted = params.targetAtWarCounts && atWar.has(target.stateId);
    const isNew = newlyIndependent.has(target.stateId);
    const needed = isNew ? Math.min(params.minStrengthPercent, NEW_STATE_STRENGTH_PERCENT) : params.minStrengthPercent;
    if (ratio < needed && !distracted) {
      skipped.push(`${target.name}: naši poeni ${Math.round(ratio)}% njihovih (treba ${needed}%).`);
      return;
    }
    // Snaga ustanka je broj sunarodnika, ne ukupno stanovnistvo grada (REQ-SW-707).
    const population = target.cities.reduce((sum, city) => sum + (Number(city.kinPopulation ?? city.population) || 0), 0);
    ranked.push({ target, population, reason: distracted && ratio < params.minStrengthPercent ? 'meta je već u ratu' : isNew && ratio < params.minStrengthPercent ? 'meta je tek proglasila nezavisnost' : `naši poeni ${Number.isFinite(ratio) ? `${Math.round(ratio)}%` : 'bez otpora'} njihovih` });
  });
  ranked.sort((left, right) => right.population - left.population);
  return { pick: ranked[0] ?? null, skipped };
}

export { NEW_STATE_STRENGTH_PERCENT, NEW_STATE_TURNS, OCCUPIED_RULES, applyOccupiedRules, classifyOccupiedCity, pickUprisingTarget };
