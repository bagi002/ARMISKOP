import { isBaseBound } from '../../../shared/movement/index.js';
import { distanceKm } from './armyFormationPositionsUi.js';
import { centerOf } from '../../../shared/military/territorialRegroupPlanner.js';

// Okupljanje formacije (REQ-SW-1361): jedinice daleko od težišta idu u svoje najbliže gradove oko njega,
// svaka u drugi grad, da brigada ne završi cijela na jednom mjestu.
const KEEP_KM = 45;

function planFormationGather(units, cities, positions) {
  if (!positions) return [];
  const placed = units.map((unit) => ({ unit, point: positions.pointOf(unit.mapCell) })).filter(({ point }) => point);
  const center = centerOf(placed.map(({ point }) => point));
  if (!center || placed.length < 2) return [];
  const far = placed.filter(({ unit, point }) => unit.engagedBattleId == null && distanceKm(point, center) > KEEP_KM);
  const keptCells = new Set(placed.filter((entry) => !far.includes(entry)).map(({ unit }) => Number(unit.mapCell)));
  const free = cities.map((city) => ({ city, point: positions.pointOf(city.cell) }))
    .filter(({ city, point }) => point && !keptCells.has(Number(city.cell)))
    .map((entry) => ({ ...entry, km: distanceKm(entry.point, center) }))
    .sort((left, right) => left.km - right.km)
    .slice(0, far.length);
  const plan = [];
  const waiting = [...far];
  while (waiting.length && free.length) {
    let best = null;
    waiting.forEach((entry, unitIndex) => free.forEach((target, cityIndex) => {
      const km = distanceKm(entry.point, target.point);
      if (!best || km < best.km) best = { unitIndex, cityIndex, km };
    }));
    const [{ unit, point }] = waiting.splice(best.unitIndex, 1);
    const [{ city, km }] = free.splice(best.cityIndex, 1);
    // Put koji jedinicu ne približava težištu nema svrhu.
    if (km >= distanceKm(point, center)) continue;
    plan.push({ unitId: Number(unit.id), cityId: city.id, cityName: city.name, km: best.km, type: isBaseBound(unit.unitType) ? 'rebase' : 'garrison' });
  }
  return plan;
}

function listCitiesByDistance(cities, stateIds, center, positions) {
  return (cities ?? []).filter((city) => stateIds.has(Number(city.stateId)))
    .map((city) => ({ id: city.id, name: city.name, cell: city.cell, km: positions ? distanceKm(positions.pointOf(city.cell), center) : null }))
    .sort((left, right) => (left.km ?? Infinity) - (right.km ?? Infinity) || left.name.localeCompare(right.name, 'sr'));
}

export { KEEP_KM, listCitiesByDistance, planFormationGather };
