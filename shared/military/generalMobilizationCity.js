import { isBaseBound } from '../movement/unitSpeedPolicy.js';
import { listMobilizationCities } from '../movement/mobilizationCityPolicy.js';
import { resolveUnitBranch } from '../weapons/armyBranchPolicy.js';
import { CITY_THREAT_KM, THREAT_RADIUS_KM, distanceKm, nearestBy, sumStrengthNear } from './generalGeometry.js';
import { resolveEffectiveGoals } from './generalGoals.js';
import { peaceAnchor } from './generalHierarchyTree.js';
import { applyMemberUnrest, districtWeight } from './generalMemberUnrest.js';
import { isPeaceGroundUnit, reachableComponents, resolvePeaceDistricts } from './generalPeaceDistricts.js';
import { buildCityPosts } from './generalPeacePosts.js';
import { buildGoalSectors } from './generalSectorPlanner.js';

// Grad mobilizacije nove jedinice AI generala (Issue #427, REQ-SW-943). Rat: najblizi bezbjedan grad sektoru kome
// najvise fali snage; mir: sjediste najslabije popunjenog vojnog okruga. Bez razloga ostaje podrazumijevani grad.
function isCitySafe(world, city) {
  const enemies = world.units.filter((unit) => world.enemyStates.has(unit.stateId));
  return sumStrengthNear(world, enemies, city.cell, CITY_THREAT_KM) <= 0
    && !(world.battles ?? []).some((battle) => distanceKm(world, battle.cell, city.cell) <= CITY_THREAT_KM);
}

// Sektori sa manjkom snage: odbrana prije napada. Pomoc savezniku se ne racuna (front nije na nasoj teritoriji).
function needySectors(world, defenseFactor) {
  const active = world.armyUnits.filter((unit) => unit.zone === 'active' && unit.cell !== null);
  return buildGoalSectors(world, resolveEffectiveGoals(world.goals)).sectors
    .filter((sector) => sector.mode !== 'support')
    .map((sector) => ({ sector, need: sector.threat * defenseFactor - sumStrengthNear(world, active, sector.center, THREAT_RADIUS_KM) }))
    .filter((entry) => entry.need > 0);
}

function createWarPicker(world, safe, defenseFactor) {
  const entries = needySectors(world, defenseFactor);
  const components = reachableComponents(world, safe.map((city) => ({ center: city.cell })));
  entries.forEach((entry) => {
    const area = components.get(entry.sector.center);
    const reachable = area === undefined ? [] : safe.filter((city) => components.get(city.cell) === area);
    entry.city = nearestBy(world, entry.sector.center, reachable)?.item ?? null;
  });
  const usable = entries.filter((entry) => entry.city);
  const planned = new Map();
  const weight = (entry) => entry.need / (1 + (planned.get(entry.city) ?? 0));
  return () => {
    // Svaka nova jedinica smanjuje potrebu sektora oko istog grada, pa se vise jedinica dijeli po sektorima.
    const [best] = [...usable].sort((left, right) => Number(left.sector.mode === 'attack') - Number(right.sector.mode === 'attack')
      || weight(right) - weight(left) || left.sector.center - right.sector.center);
    if (!best) return null;
    planned.set(best.city, (planned.get(best.city) ?? 0) + 1);
    return { city: best.city, reason: best.sector.label };
  };
}

function createPeacePicker(world, safe, base) {
  const goals = world.goals ?? [];
  const posts = buildCityPosts(world, goals);
  applyMemberUnrest(world, posts);
  const model = resolvePeaceDistricts(world, goals, posts);
  const home = model.districtOf(base.cell);
  if (!home) return () => null;
  const loads = model.byComponent.get(model.components.get(Number(base.cell)))
    .map((district) => ({ district, weight: districtWeight(district), count: 0 }));
  world.armyUnits.filter((unit) => isPeaceGroundUnit(unit, world)).forEach((unit) => {
    const load = loads.find(({ district }) => district === model.districtOf(peaceAnchor(unit)));
    if (load) load.count += 1;
  });
  const ratio = (load) => load.count / load.weight;
  return () => {
    // Pri jednakoj popunjenosti prednost ima okrug podrazumijevanog grada.
    const [best] = [...loads].sort((left, right) => ratio(left) - ratio(right)
      || Number(right.district === home) - Number(left.district === home) || left.district.index - right.district.index);
    best.count += 1;
    if (best.district === home) return null;
    const ids = new Set(best.district.posts.map((post) => post.cityId));
    const city = nearestBy(world, best.district.hq.center, safe.filter((entry) => ids.has(entry.id)))?.item;
    return city ? { city, reason: `okrug ${best.district.hq.label}` } : null;
  };
}

// Dopunjava radnje 'newUnit' sa mapCell i razlogom; bez mapCell jedinica nastaje u podrazumijevanom gradu.
// UN, gerila vlade u egzilu i ustanici u ratu ostaju na svojim pravilima.
function assignMobilizationCities(world, actions, { defenseFactor = 1.2 } = {}) {
  if (!world || world.isUn || world.guerrilla || !actions.some((action) => action.kind === 'newUnit')) return actions;
  const atWar = world.enemyStates.size > 0;
  if (world.insurgency && atWar) return actions;
  const allowed = listMobilizationCities(world.cities, {
    stateId: world.stateId, ownStateIds: [...world.ownStates].filter((id) => !world.enemyStates.has(id)), holderByCell: world.holderByCell
  });
  if (!allowed.length) return actions;
  const base = allowed.find((city) => city.cell === world.baseCell) ?? allowed[0];
  const safe = allowed.filter((city) => isCitySafe(world, city));
  // Ugrozen podrazumijevani grad: najblizi bezbjedan; kad su svi ugrozeni, ostaje podrazumijevani.
  const refuge = safe.includes(base) ? null : nearestBy(world, base.cell, safe)?.item ?? null;
  let pick = () => null;
  if (atWar) pick = createWarPicker(world, safe, defenseFactor);
  else if (world.peaceGarrisons) pick = createPeacePicker(world, safe, base);
  return actions.map((action) => {
    if (action.kind !== 'newUnit') return action;
    const fitsPlan = atWar ? !isBaseBound(action.unitType) : resolveUnitBranch(action.unitType) === 'ground';
    const choice = (fitsPlan ? pick() : null) ?? (refuge ? { city: refuge, reason: `${base.name} je ugrožen` } : null);
    if (!choice || choice.city === base) return action;
    return { ...action, mapCell: choice.city.cell, reason: `${action.reason}; mobilizacija: ${choice.city.name} (${choice.reason})` };
  });
}

export { assignMobilizationCities };
