// Gradovi u kojima drzava smije mobilisati novu jedinicu (Issue #427, REQ-SW-941): grad je zvanicno njen I ona ga
// drzi. Nije dozvoljen njen grad pod tudjom okupacijom ni tudji grad koji ona okupira. Konfederacija mobilise u
// gradovima svojih clanica; grad jedne clanice koji drzi druga clanica je okupiran, a onaj koji drzi sama KF nije.
// city: { id, name, cell, stateId, officialStateId, isCapital, population }.
function isMobilizationCity(city, { stateId, ownStateIds, holderByCell }) {
  const holder = holderByCell.get(Number(city.cell));
  const official = city.officialStateId;
  if (holder === undefined || holder === null || official === undefined || official === null) return false;
  const own = new Set([...ownStateIds].map(Number));
  return own.has(Number(official)) && own.has(Number(holder))
    && (Number(holder) === Number(official) || Number(holder) === Number(stateId));
}

// Dozvoljeni gradovi: glavni grad, pa gradovi same drzave, pa po broju stanovnika.
function listMobilizationCities(cities, scope) {
  return cities.filter((city) => isMobilizationCity(city, scope)).sort((left, right) => Number(right.isCapital) - Number(left.isCapital)
    || Number(Number(right.stateId) === Number(scope.stateId)) - Number(Number(left.stateId) === Number(scope.stateId))
    || Number(right.population) - Number(left.population) || Number(left.id) - Number(right.id));
}

export { isMobilizationCity, listMobilizationCities };
