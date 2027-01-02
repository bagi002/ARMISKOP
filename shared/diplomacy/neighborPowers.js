// Države kao sile (REQ-SW-1441, REQ-SW-1445, REQ-SW-1520): za sve ostale, članica je dio svoje konfederacije.
// neighborsOf: Map vlasnik -> susjedni vlasnici sa karte; confederationOf: Map članica -> konfederacija.
function resolvePowerOf(confederationOf) {
  return (id) => confederationOf?.get(Number(id)) ?? Number(id);
}

function listMembersOf(confederationOf, stateId) {
  return [...(confederationOf ?? [])].filter(([, confederationId]) => Number(confederationId) === Number(stateId)).map(([memberId]) => Number(memberId));
}

// Konfederacija sa svim članicama, ili sama država.
function statesOfPower(confederationOf, stateId) {
  return [Number(stateId), ...listMembersOf(confederationOf, stateId)];
}

// Republika gleda svoju granicu, a konfederacija granice svih članica; sopstvena sila nikad nije susjed.
function collectNeighborPowers({ stateId, confederationOf, neighborsOf }) {
  const powerOf = resolvePowerOf(confederationOf);
  const powers = new Set(statesOfPower(confederationOf, stateId).flatMap((id) => [...(neighborsOf.get(id) ?? [])]).map(powerOf));
  powers.delete(powerOf(stateId));
  return powers;
}

// Susjedi za odluke vlade: strane sile, a članici i druge članice sa kojima graniči (odnosi unutar konfederacije ostaju njeni).
function createNeighborLookup(neighborsOf, confederationOf) {
  const powerOf = resolvePowerOf(confederationOf);
  return (stateIdValue) => {
    const stateId = Number(stateIdValue);
    const fellows = [...(neighborsOf.get(stateId) ?? [])].map(Number).filter((id) => powerOf(id) === powerOf(stateId) && id !== stateId);
    return new Set([...collectNeighborPowers({ stateId, confederationOf, neighborsOf }), ...fellows]);
  };
}

// Zbir vojnih poena (REQ-011): poeni konfederacije već sadrže poene članica, pa se članica uz nju ne broji ponovo.
function sumPowerPoints(points, stateIds, confederationOf) {
  const ids = new Set([...stateIds].map(Number));
  return [...ids].filter((id) => !ids.has(confederationOf?.get(id))).reduce((sum, id) => sum + (points?.get(id) ?? 0), 0);
}

export { collectNeighborPowers, createNeighborLookup, listMembersOf, resolvePowerOf, statesOfPower, sumPowerPoints };
