import { placeKeyOf } from '../education/workplace/workplaceModel.js';
import { resolveWorkplaceType } from '../education/workplace/workplaceTypes.js';

// Koliko inženjer po potezu donosi na sadašnjem mjestu (REQ-SW-1669): procjena njegove vrste radnog mjesta iz modela
// (#1179), pa nova vrsta mjesta ulazi u račun čim postoji. places: Map(ključ mjesta -> mjesto); levelSumsOf(ključ):
// zbir nivoa po vještini ljudi na mjestu, zajedno sa njim.
function resolveWorkplaceValue(engineer, { places, levelSumsOf }) {
  const key = placeKeyOf(engineer);
  const place = key ? places.get(key) : null;
  if (!place || place.isOccupied) return 0;
  const sums = levelSumsOf(key);
  const others = { ...sums, [engineer.skill]: Math.max(0, (sums[engineer.skill] ?? 0) - engineer.level) };
  const value = resolveWorkplaceType(place.type).estimateEarnings({ place, engineer, others, levelSumsOf });
  return Math.max(0, value);
}

export { resolveWorkplaceValue };
