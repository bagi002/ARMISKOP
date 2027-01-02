import { placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';

// Zaposleni po vrsti mjesta i slobodna mjesta države (REQ-SW-1747).
const KINDS = Object.freeze(['factory', 'science', 'development']);
const zeroKinds = () => Object.fromEntries(KINDS.map((kind) => [kind, 0]));

function summarizeEmployedKinds(engineers) {
  const totals = zeroKinds();
  engineers.forEach((engineer) => {
    const kind = engineer.factoryId === null || engineer.factoryId === undefined ? engineer.workplaceType : 'factory';
    if (kind in totals) totals[kind] += 1;
  });
  return totals;
}

// places: mjesta tržišta ({ key, type, stateId, capacity, isOccupied }); okupirana i bez ograničenja se ne broje.
function summarizeOpenSeats(places, employed, owners) {
  const taken = new Map();
  employed.forEach((engineer) => taken.set(placeKeyOf(engineer), (taken.get(placeKeyOf(engineer)) ?? 0) + 1));
  const totals = zeroKinds();
  places.filter((place) => owners.has(place.stateId) && !place.isOccupied && place.capacity !== null && place.type in totals)
    .forEach((place) => { totals[place.type] += Math.max(0, place.capacity - (taken.get(place.key) ?? 0)); });
  return totals;
}

export { summarizeEmployedKinds, summarizeOpenSeats };
