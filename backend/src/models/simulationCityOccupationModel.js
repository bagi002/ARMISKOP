const officialCache = new WeakMap();

function buildOfficialByCell(map) {
  if (!officialCache.has(map)) {
    officialCache.set(map, new Map(map.landCells.map((cell, local) => [Number(cell), Number(map.officials[local])])));
  }
  return officialCache.get(map);
}

// Zvanicni vlasnik celije grada (officials); grad pripada drzavi koja ga stvarno drzi (holders).
function resolveCityOfficialStateId(map, city) {
  if (!map) return null;
  const official = buildOfficialByCell(map).get(Number(city.cell));
  return official === undefined || Number.isNaN(official) ? null : official;
}

// Grad je okupiran dok ga drzi drzava koja nije zvanicni vlasnik njegove celije (tokom rata);
// posle mira ili kraja rata stanje na terenu postaje zvanicno i grad vise nije okupiran.
function isCityOccupied(map, city) {
  const official = resolveCityOfficialStateId(map, city);
  return official !== null && official !== Number(city.stateId);
}

function resolveCityOccupation(map, city) {
  return { isOccupied: isCityOccupied(map, city), officialStateId: resolveCityOfficialStateId(map, city) };
}

export { isCityOccupied, resolveCityOccupation, resolveCityOfficialStateId };
