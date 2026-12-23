import { MAP_KM_PER_UNIT } from '../map/index.js';

// Mjesta u miru (REQ-SW-1433): svaki bataljon dobija grad. Prvo slobodan grad u svom dijelu, pa slobodan u prostoru svoje
// formacije, pa zajednički grad u tom prostoru, a bez grada u prostoru najbliži svoj grad. Veći grad prima više bataljona.
const STAY_KM = 25;
const NEAR_KM = 10;
const BIG_CITY_BONUS = 2;

const distance = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const sizeOf = (city, largest) => 1 + BIG_CITY_BONUS * ((city.population ?? 0) / largest);

// Najmanja ocjena; kod iste ocjene manji id, da isti prostor uvijek daje isti prijedlog.
function pickLowest(cities, scoreOf) {
  return cities.reduce((best, city) => {
    const score = scoreOf(city);
    return !best || score < best.score || (score === best.score && Number(city.id) < Number(best.city.id)) ? { city, score } : best;
  }, null)?.city ?? null;
}

// Grad za jedinicu bez zadatog prostora: blizina, a zauzet grad vrijedi kao dalji, srazmjerno svojoj veličini.
function pickNearbyCity({ point, cities, occupants, largest, pointOf, kmPerUnit = MAP_KM_PER_UNIT }) {
  return pickLowest(cities, (city) => (distance(pointOf(city.cell), point) * kmPerUnit + NEAR_KM) * ((occupants.get(city.cell) ?? 0) + 1) / sizeOf(city, largest));
}

const largestOf = (cities) => Math.max(1, ...cities.map((city) => city.population ?? 0));
const middleOf = (points) => ({ x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length });

// parts: [{ unit: { id, cell, isAtBase }, cells }] jedne formacije, area: ćelije njenog prostora, cities: svi svoji gradovi.
// occupants (ćelija -> broj jedinica) se dopunjava. Vraća [{ unitId, cell, cityId, isStaying, isOutside }].
function planPeacePosts({ pointOf, parts, area, cities, occupants }) {
  const largest = largestOf(cities);
  const cityByCell = new Map(cities.map((city) => [city.cell, city]));
  const inArea = new Set(area);
  const areaCities = cities.filter((city) => inArea.has(city.cell));
  const isFree = (city) => !occupants.has(city.cell);
  const posts = [];
  const place = (unit, cell, cityId, isOutside = false) => {
    if (cityId !== null) occupants.set(cell, (occupants.get(cell) ?? 0) + 1);
    posts.push({ unitId: unit.id, cell, cityId, isStaying: cell === unit.cell, isOutside });
  };
  // Dijelovi idu redom po prostoru, a ne po jedinicama, pa ponovljen raspored daje ista mjesta.
  const ordered = parts.map((part) => ({ ...part, first: part.cells.reduce((low, cell) => Math.min(low, cell), Infinity), middle: middleOf(part.cells.map(pointOf)) }))
    .sort((left, right) => left.first - right.first || left.unit.id - right.unit.id);
  const closest = (list, middle) => pickLowest(list, (city) => distance(pointOf(city.cell), middle) / sizeOf(city, largest));
  const waiting = ordered.filter(({ unit, cells, middle }) => {
    // Avijacija u vazduhoplovnoj bazi u prostoru formacije ostaje u njoj.
    if (unit.isAtBase && inArea.has(unit.cell)) return place(unit, unit.cell, null);
    const own = new Set(cells);
    const current = cityByCell.get(unit.cell);
    const isNear = current && own.has(unit.cell) && isFree(current) && distance(pointOf(unit.cell), middle) * MAP_KM_PER_UNIT <= STAY_KM;
    const city = isNear ? current : closest(areaCities.filter((entry) => own.has(entry.cell) && isFree(entry)), middle);
    return city ? place(unit, city.cell, city.id) : true;
  });
  waiting.forEach(({ unit, middle }) => {
    const shared = () => pickLowest(areaCities, (city) => occupants.get(city.cell) / sizeOf(city, largest));
    const city = closest(areaCities.filter(isFree), middle) ?? shared() ?? pickNearbyCity({ point: middle, cities, occupants, largest, pointOf });
    place(unit, city.cell, city.id, !inArea.has(city.cell));
  });
  return posts;
}

export { largestOf, pickNearbyCity, planPeacePosts };
