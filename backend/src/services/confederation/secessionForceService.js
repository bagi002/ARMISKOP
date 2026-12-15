import { listLoyalMemberIds } from '../../../../shared/confederation/index.js';
import { all } from '../../config/database.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listActiveWarSides, loadOwnArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';

// Odnos snaga i manjine pri otcjepljenju (REQ-SW-760): ulaz za assessSecessionWar.

// Udio stanovnika republike koji pripadaju titularnim narodima drzava koje ostaju uz KF.
async function loadKinShare(simulationId, republicId, loyalIds) {
  const titular = await loadStateNationalityMap(simulationId);
  const own = titular.get(Number(republicId));
  const nations = new Set(loyalIds.map((id) => titular.get(id)).filter((nation) => nation != null && nation !== own));
  const compositions = await loadCityCompositions(simulationId);
  const cities = await all('SELECT id FROM simulation_cities WHERE simulation_id = ? AND state_id = ?;', [simulationId, republicId]);
  let total = 0;
  let kin = 0;
  cities.forEach((city) => (compositions.get(Number(city.id)) ?? new Map()).forEach((count, nation) => {
    total += Number(count) || 0;
    if (nations.has(nation)) kin += Number(count) || 0;
  }));
  return total > 0 ? kin / total : 0;
}

async function loadSecessionStrength(simulationId, confederationId, republicId) {
  const members = await listConfederationRules(simulationId, confederationId);
  const loyalIds = [Number(confederationId), ...listLoyalMemberIds(members, republicId)];
  const armyPoints = await loadOwnArmyPoints(simulationId);
  return {
    loyalIds,
    federalPoints: loyalIds.reduce((sum, id) => sum + (armyPoints.get(id) ?? 0), 0),
    republicPoints: armyPoints.get(Number(republicId)) ?? 0
  };
}

async function loadSecessionForce(simulationId, confederationId, republicId) {
  const { loyalIds, federalPoints, republicPoints } = await loadSecessionStrength(simulationId, confederationId, republicId);
  const wars = await listActiveWarSides(simulationId);
  return {
    federalPoints,
    republicPoints,
    kinShare: await loadKinShare(simulationId, republicId, loyalIds),
    atWar: wars.some((war) => [...war.sides.A, ...war.sides.B].includes(Number(confederationId)))
  };
}

export { loadSecessionForce, loadSecessionStrength };
