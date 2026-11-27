// Jurisdikcija vlade u egzilu (REQ-SW-697): tacno jedna drzava nad cijim gradovima vlada ima
// porez dijaspore, regrutaciju i ustanak. Bez baze: ulaz su obicne mape i nizovi.
//
// exileIds: Set/niz vlada u egzilu; nationalityByState: Map(stateId -> nationalityId);
// kinHosts: Map(movementStateId -> hostStateId) iz simulation_kin_movements;
// cities: [{ id, stateId }] (zvanicna drzava grada); compositions: Map(cityId -> Map(nationalityId -> broj));
// regularIds: Set regularnih drzava (nije egzil, KF, UN ni pripojena).
function isEligibleHost(hostId, nationalityId, { regularIds, nationalityByState }) {
  if (hostId === null || hostId === undefined) return false;
  const id = Number(hostId);
  return regularIds.has(id) && nationalityByState.get(id) !== nationalityId;
}

// Map(stateId -> broj stanovnika nacionalnosti u zvanicnim gradovima te drzave).
function countNationalityByState(nationalityId, cities, compositions) {
  const totals = new Map();
  cities.forEach((city) => {
    const count = Number(compositions.get(Number(city.id))?.get(nationalityId) ?? 0);
    if (count <= 0) return;
    const stateId = Number(city.stateId);
    totals.set(stateId, (totals.get(stateId) ?? 0) + count);
  });
  return totals;
}

function pickLargestHost(nationalityId, cities, compositions, eligibility) {
  let best = null;
  for (const [stateId, count] of countNationalityByState(nationalityId, cities, compositions)) {
    if (!isEligibleHost(stateId, nationalityId, eligibility)) continue;
    if (!best || count > best.count || (count === best.count && stateId < best.stateId)) best = { stateId, count };
  }
  return best ? best.stateId : null;
}

function resolveExileJurisdictions({ exileIds, nationalityByState, kinHosts = new Map(), cities = [], compositions = new Map(), regularIds }) {
  const eligibility = { regularIds, nationalityByState };
  const result = new Map();
  [...exileIds].map(Number).forEach((exileId) => {
    const nationalityId = nationalityByState.get(exileId);
    if (nationalityId === undefined || nationalityId === null) {
      result.set(exileId, null);
      return;
    }
    const host = kinHosts.get(exileId);
    if (isEligibleHost(host, nationalityId, eligibility)) {
      result.set(exileId, Number(host));
      return;
    }
    result.set(exileId, pickLargestHost(nationalityId, cities, compositions, eligibility));
  });
  return result;
}

// Vlade u egzilu koje primaju porez dijaspore iz grada drzave cityStateId. Bez mape jurisdikcija
// (stari pozivaoci) nema filtera.
function filterDiasporaReceivers(receivers, cityStateId, jurisdictionOf) {
  if (!jurisdictionOf) return receivers;
  return receivers.filter((stateId) => {
    const jurisdiction = jurisdictionOf.get(Number(stateId));
    return jurisdiction !== null && jurisdiction !== undefined && Number(jurisdiction) === Number(cityStateId);
  });
}

export { filterDiasporaReceivers, resolveExileJurisdictions };
