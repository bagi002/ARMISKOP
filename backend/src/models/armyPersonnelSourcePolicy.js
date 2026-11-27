import { addToComposition, allocateLargestRemainder, takeFromComposition } from '../../../shared/economy/index.js';
import { isCityOccupied } from './simulationCityOccupationModel.js';

// Izvor vojnika (REQ-SW-319): zvanicni neokupirani gradovi izvornih drzava srazmjerno stanovnistvu;
// bez njih dijaspora (gradovi sa stanovnicima nacionalnosti drzave, samo ta nacionalnost).
// jurisdictionStateId: vlada u egzilu regrutuje samo u gradovima drzave jurisdikcije (REQ-SW-697);
// undefined = bez ogranicenja, null = vlada bez jurisdikcije (nema dijaspore).
function buildPersonnelPool({ cities, compositions, sourceStateIds, nationalityId, nationalityByState, map, jurisdictionStateId = undefined }) {
  const own = cities
    .filter((city) => sourceStateIds.has(Number(city.state_id)) && Number(city.population) > 0)
    .filter((city) => !isCityOccupied(map, { cell: Number(city.map_cell), stateId: Number(city.state_id) }))
    .map((city) => ({
      cityId: Number(city.id), available: Number(city.population), weight: Number(city.population), homeNationality: nationalityByState.get(Number(city.state_id))
    }));
  if (own.length > 0) return { mode: 'cities', entries: own };

  const inJurisdiction = (city) => jurisdictionStateId === undefined
    || (jurisdictionStateId !== null && Number(city.state_id) === Number(jurisdictionStateId));
  const diaspora = cities.filter(inJurisdiction).map((city) => {
    const count = Number(compositions.get(Number(city.id))?.get(nationalityId) ?? 0);
    return { cityId: Number(city.id), available: count, weight: count, homeNationality: nationalityId };
  }).filter((entry) => entry.available > 0);
  return { mode: 'diaspora', entries: diaspora };
}

function poolCapacity(pool) {
  return pool.entries.reduce((sum, entry) => sum + entry.available, 0);
}

// Raspodjela broja ljudi po gradovima izvora (najveci ostatak, nikad vise od dostupnog kod regrutacije).
function allocatePersonnel(pool, count, { limitToAvailable }) {
  const parts = allocateLargestRemainder(count, pool.entries.map((entry) => entry.weight));
  return pool.entries.map((entry, index) => ({
    ...entry,
    count: limitToAvailable ? Math.min(entry.available, parts[index] ?? 0) : (parts[index] ?? 0)
  })).filter((entry) => entry.count > 0);
}

// Novi nacionalni sastav grada posle regrutacije (srazmjerno ili samo dijaspora) ili demobilizacije.
function applyCompositionChange(composition, entry, mode, sign) {
  const next = new Map(composition ?? []);
  if (sign > 0) {
    if (entry.homeNationality === undefined) return next;
    addToComposition(next, new Map([[entry.homeNationality, entry.count]]));
    return next;
  }
  const taken = mode === 'diaspora'
    ? new Map([[entry.homeNationality, Math.min(entry.count, next.get(entry.homeNationality) ?? 0)]])
    : takeFromComposition(next, entry.count);
  addToComposition(next, taken, -1);
  return next;
}

export { allocatePersonnel, applyCompositionChange, buildPersonnelPool, poolCapacity };
