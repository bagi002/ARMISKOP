import { FAR_KM } from '../../../shared/military/thoroughRegroupPlanner.js';
import { centerOf } from '../../../shared/military/territorialRegroupPlanner.js';
import { isBaseBound } from '../../../shared/movement/index.js';
import { distanceKm } from './armyFormationPositionsUi.js';

// Premještanje dalekih jedinica (REQ-SW-1376): jedinica ostaje u svojoj formaciji i ide u najbliži svoj slobodan grad
// blizu sredine formacije. Svaka ide u drugi grad, pa vojska ostaje raspoređena po teritoriji.
const NEAR_CENTER_KM = 90;

function planArmyRelocation({ members, unitById, cities, positions, isOrderable = () => true }) {
  if (!positions) return [];
  const placedCities = cities.map((city) => ({ city, point: positions.pointOf(city.cell) })).filter(({ point }) => point);
  const taken = new Set(members.map((member) => Number(unitById.get(member.id)?.mapCell)));
  const byFormation = groupByFormation(members);
  const far = [...byFormation.values()].filter((own) => own.length > 1).flatMap((own) => {
    const center = centerOf(own);
    return own.map((member) => ({ member, center, km: distanceKm(member, center) }));
  }).filter(({ member, km }) => km >= FAR_KM && isOrderable(member.id)).sort((left, right) => right.km - left.km);
  return far.flatMap(({ member, center, km }) => {
    const target = placedCities.filter(({ city, point }) => !taken.has(Number(city.cell)) && distanceKm(point, center) <= NEAR_CENTER_KM)
      .map((entry) => ({ ...entry, travelKm: distanceKm(entry.point, member) }))
      .sort((left, right) => left.travelKm - right.travelKm)[0];
    if (!target) return [];
    taken.add(Number(target.city.cell));
    return [{
      memberId: member.id, formationId: member.formationId, cityId: target.city.id, cityName: target.city.name, fromCity: member.city,
      kmBefore: km, kmAfter: distanceKm(target.point, center), travelKm: target.travelKm, point: target.point,
      type: isBaseBound(unitById.get(member.id)?.unitType) ? 'rebase' : 'garrison'
    }];
  });
}

function groupByFormation(members) {
  const groups = new Map();
  members.forEach((member) => groups.set(member.formationId, [...(groups.get(member.formationId) ?? []), member]));
  return groups;
}

export { NEAR_CENTER_KM, planArmyRelocation };
