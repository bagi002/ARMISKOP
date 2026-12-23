import { MAP_KM_PER_UNIT } from '../map/constants.js';
import { cellCenterX, cellCenterY, neighborIndex } from '../map/hexGrid.js';
import { partitionCells } from '../map/zoneGrowth.js';
import { matchMinCost } from './minCostMatching.js';
import { largestOf, pickNearbyCity } from './peaceCityPosts.js';

// Ko se pomjera kada se granica pomjeri (REQ-SW-1434): što manje jedinica. Ko je u novom prostoru svoje formacije ostaje.
// Ostali idu u najbliži grad u njemu. Još jedna jedinica kreće samo kada bi dobijeni dio inače i dalje držao susjed.
const FIELD_KM = 60;
const NO_CITY_COST = 1e5;
const BORDER_COST_KM = 15;
const SHARE_COST_KM = 40;
const MIN_GAINED_CELLS = 6;
const HELD_SHARE = 0.5;
const MIN_IMPROVEMENT = 0.25;
const MAX_EXTRA_MOVES = 2;
const CANDIDATE_CITIES = 3;
const CANDIDATE_UNITS = 4;

const bestOf = (list, scoreOf, keyOf) => list.reduce((best, entry) => {
  const score = scoreOf(entry);
  return !best || score < best.score || (score === best.score && keyOf(entry) < keyOf(best.entry)) ? { entry, score } : best;
}, null)?.entry ?? null;
const nearest = (list, scoreOf, count) => list.map((entry) => ({ entry, score: scoreOf(entry) })).sort((left, right) => left.score - right.score).slice(0, count).map(({ entry }) => entry);

// formations: [{ id, weight, cells, gained, units: [{ id, cell, needsCity, isAir, isAtBase }] }], gdje su units samo jedinice koje se smiju
// pomjeriti, a fixedCells ćelije ostalih. cities: svi svoji gradovi, occupants: ćelija -> tuđe jedinice, regionOf(cell): povezan
// dio kopna. Vraća { posts: [{ unitId, cell, cityId, isStaying, isOutside }], stranded: [id] }.
function planBorderPosts({ grid, formations, cities, occupants = new Map(), regionOf, isPeace }) {
  const pointOf = (cell) => ({ x: cellCenterX(grid, cell), y: cellCenterY(grid, cell) });
  const km = (from, to) => Math.hypot(pointOf(from).x - pointOf(to).x, pointOf(from).y - pointOf(to).y) * MAP_KM_PER_UNIT;
  const cityByCell = new Map(cities.map((city) => [city.cell, city]));
  const largest = largestOf(cities);
  const load = new Map(occupants);
  const posts = new Map();
  const stranded = [];
  const canReach = (unit, cell) => unit.isAir || regionOf(unit.cell) === regionOf(cell);
  const isHoused = (unit) => cityByCell.has(unit.cell) || unit.isAtBase;
  const put = (unit, cell, { isOutside = false } = {}) => {
    const previous = posts.get(unit.id);
    if (previous) load.set(previous.cell, load.get(previous.cell) - 1);
    load.set(cell, (load.get(cell) ?? 0) + 1);
    posts.set(unit.id, { unitId: unit.id, cell, cityId: cityByCell.get(cell)?.id ?? null, isStaying: cell === unit.cell, isOutside });
  };
  const isFree = (cell) => !load.get(cell);

  const areas = formations.map((formation) => ({ ...formation, inside: new Set(formation.cells) }));
  const homeless = areas.map(({ inside, units }) => units.filter((unit) => {
    const stays = inside.has(unit.cell) && (isHoused(unit) || !(isPeace || unit.needsCity));
    if (stays) put(unit, unit.cell);
    return !stays;
  }));

  const placeInField = (unit, { cells, inside }) => {
    const isEdge = (cell) => [0, 1, 2, 3, 4, 5].some((direction) => !inside.has(neighborIndex(grid, cell, direction)));
    const cell = bestOf(cells.filter((entry) => isFree(entry) && canReach(unit, entry)), (entry) => km(unit.cell, entry) + (isEdge(entry) ? BORDER_COST_KM : 0), (entry) => entry);
    if (cell === null) stranded.push(unit.id);
    else put(unit, cell);
  };
  const placeRest = (unit, area) => {
    if (!isPeace && !unit.needsCity) return placeInField(unit, area);
    const shared = bestOf(cities.filter((city) => area.inside.has(city.cell) && canReach(unit, city.cell)),
      (city) => km(unit.cell, city.cell) + (SHARE_COST_KM * (load.get(city.cell) ?? 0)) / (1 + (2 * city.population) / largest), (city) => Number(city.id));
    if (shared) return put(unit, shared.cell);
    const reachable = isPeace ? cities.filter((city) => canReach(unit, city.cell)) : [];
    if (!reachable.length) return stranded.push(unit.id);
    return put(unit, pickNearbyCity({ point: pointOf(unit.cell), cities: reachable, occupants: load, largest, pointOf }).cell, { isOutside: true });
  };
  areas.forEach((area, index) => {
    const units = homeless[index];
    if (!units.length) return;
    const free = cities.filter((city) => area.inside.has(city.cell) && isFree(city.cell));
    // Prazne kolone znače „nema slobodnog grada“; u ratu je teren bolji od grada koji je dalje od FIELD_KM.
    const columns = matchMinCost(units.map((unit) => [
      ...free.map((city) => (canReach(unit, city.cell) ? km(unit.cell, city.cell) : NO_CITY_COST * 2)),
      ...units.map(() => (isPeace || unit.needsCity ? NO_CITY_COST : FIELD_KM))
    ]));
    const rest = units.filter((unit, row) => {
      const city = free[columns[row]];
      if (!city || !canReach(unit, city.cell)) return true;
      put(unit, city.cell);
      return false;
    });
    rest.forEach((unit) => placeRest(unit, area));
  });

  coverGained({ grid, areas, cities, posts, isPeace, isFree, canReach, km, put });
  return { posts: areas.flatMap(({ units }) => units.map((unit) => posts.get(unit.id)).filter(Boolean)), stranded };
}

const centerOf = (grid, cells) => ({
  x: cells.reduce((sum, cell) => sum + cellCenterX(grid, cell), 0) / cells.length,
  y: cells.reduce((sum, cell) => sum + cellCenterY(grid, cell), 0) / cells.length
});

// Ko bi držao prostor kada jedinice stignu, po istom računu po kojem ga karta boji (REQ-SW-1246).
function predictOwners(grid, areas, posts) {
  const zones = partitionCells(grid, areas.flatMap(({ cells }) => cells), areas.map(({ id, weight, units, fixedCells = [] }) => {
    const cells = [...fixedCells, ...units.map((unit) => posts.get(unit.id)?.cell ?? unit.cell)];
    return { id, weight, cells, ...centerOf(grid, cells.length ? cells : [areas[0].cells[0]]) };
  }));
  return new Map([...zones].flatMap(([id, cells]) => cells.map((cell) => [cell, id])));
}

const countMissing = (owners, id, cells) => cells.filter((cell) => owners.get(cell) !== id).length;

function coverGained({ grid, areas, cities, posts, isPeace, isFree, canReach, km, put }) {
  const wrongCount = (owners) => areas.reduce((sum, { id, cells }) => sum + countMissing(owners, id, cells), 0);
  for (let extra = 0; extra < MAX_EXTRA_MOVES; extra += 1) {
    const owners = predictOwners(grid, areas, posts);
    const area = areas.find(({ id, gained, units }) => units.length && gained.length >= MIN_GAINED_CELLS && countMissing(owners, id, gained) > gained.length * HELD_SHARE);
    if (!area) return;
    const center = centerOf(grid, area.gained);
    const middle = bestOf(area.gained, (cell) => Math.hypot(cellCenterX(grid, cell) - center.x, cellCenterY(grid, cell) - center.y), (cell) => cell);
    const inGained = new Set(area.gained);
    const spots = cities.filter((city) => inGained.has(city.cell) && isFree(city.cell)).map((city) => city.cell);
    const targets = spots.length ? nearest(spots, (cell) => km(cell, middle), CANDIDATE_CITIES) : isPeace ? [] : [middle];
    const before = wrongCount(owners);
    const options = nearest(area.units.filter((unit) => posts.has(unit.id)), (unit) => km(posts.get(unit.id).cell, middle), CANDIDATE_UNITS).flatMap((unit) => targets
      .filter((cell) => canReach(unit, cell) && (cityHolds(cities, cell) || !unit.needsCity))
      .map((cell) => {
        const wrong = wrongCount(predictOwners(grid, areas, new Map([...posts, [unit.id, { cell }]])));
        return { unit, cell, wrong, cost: wrong + km(unit.cell, cell) / 100 };
      }));
    const best = bestOf(options, ({ cost }) => cost, ({ unit }) => unit.id);
    if (!best || before - best.wrong < area.gained.length * MIN_IMPROVEMENT) return;
    put(best.unit, best.cell);
  }
}

const cityHolds = (cities, cell) => cities.some((city) => city.cell === cell);

export { planBorderPosts };
