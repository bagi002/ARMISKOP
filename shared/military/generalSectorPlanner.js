import {
  CITY_THREAT_KM, THREAT_RADIUS_KM, clusterSectors, distanceKm, holderOf, nearestBy, resolveFrontCells, sumStrengthNear
} from './generalGeometry.js';
import { statesOfPower } from '../diplomacy/neighborPowers.js';
import { ATTACK_REACH_KM, resolveAttackReach } from './generalAttackReach.js';

// Sektori iz ciljeva (REQ-SW-392, REQ-SW-393, REQ-SW-474). Sektor: { goalId, priority, mode: defend | attack | support,
// center, threat, target: { cityId } | { cell } | null, label }.
const ATTACK_TARGET_KM = 150;

function unitsOfStates(world, states) {
  return world.units.filter((unit) => states.has(unit.stateId) && unit.armyId !== world.armyId);
}

// Centar sektora = celija sa najvecom lokalnom prijetnjom (ne prva po indeksu), da se front ne napusta (REQ-SW-560).
function resolveSectorCenter(world, cells, threatUnits) {
  if (!cells.length) return null;
  let best = cells[0];
  let bestThreat = -1;
  cells.forEach((cell) => {
    const threat = sumStrengthNear(world, threatUnits, cell, THREAT_RADIUS_KM);
    if (threat > bestThreat || (threat === bestThreat && cell < best)) {
      best = cell;
      bestThreat = threat;
    }
  });
  return best;
}

function frontSectors(world, ownSet, threatSet, goal, mode, label) {
  const threatUnits = unitsOfStates(world, threatSet);
  return clusterSectors(world, resolveFrontCells(world, ownSet, threatSet)).map((sector) => {
    const center = resolveSectorCenter(world, sector.cells, threatUnits) ?? sector.center;
    return {
      goalId: goal.id,
      priority: goal.priority,
      mode,
      center,
      cells: sector.cells,
      label,
      threat: sumStrengthNear(world, threatUnits, center, THREAT_RADIUS_KM),
      target: null
    };
  });
}

function cityLabel(city) {
  return city?.name ?? 'grad';
}

// Meta napada uz sektor: grad mete u 150 km, inace susjedna celija mete najbliza centru.
function resolveAttackTarget(world, center, targetSet) {
  const cities = world.cities.filter((city) => targetSet.has(holderOf(world, city.cell)));
  const city = nearestBy(world, center, cities);
  if (city && city.km <= ATTACK_TARGET_KM) return { cityId: city.item.id, cell: city.item.cell, name: city.item.name };
  let best = null;
  let bestKm = Infinity;
  for (const [cell, holder] of world.holderByCell) {
    if (!targetSet.has(Number(holder))) continue;
    const km = distanceKm(world, center, Number(cell));
    if (km < bestKm) {
      best = Number(cell);
      bestKm = km;
    }
  }
  return best === null ? null : { cell: best };
}

function capturedPercent(world, goal) {
  const baseline = Number(goal.params.baselineCells) || 0;
  if (baseline <= 0) return 0;
  const current = world.cellCounts.get(Number(goal.params.targetStateId)) ?? 0;
  return Math.max(0, ((baseline - current) / baseline) * 100);
}

function cityAttackSectors(world, goal, cities, label, { liberate = false, first = false } = {}) {
  const enemyUnits = unitsOfStates(world, world.enemyStates);
  return cities.filter((city) => world.enemyStates.has(holderOf(world, city.cell))).map((city) => ({
    goalId: goal.id, priority: goal.priority, mode: 'attack', center: city.cell, label: `${label}: ${cityLabel(city)}`,
    threat: sumStrengthNear(world, enemyUnits, city.cell, THREAT_RADIUS_KM),
    target: { cityId: city.id, cell: city.cell, name: city.name },
    liberate: Boolean(liberate),
    first: Boolean(first)
  }));
}

function threatenedCitySectors(world, goal) {
  const enemyUnits = unitsOfStates(world, world.enemyStates);
  return world.cities.filter((city) => world.ownStates.has(holderOf(world, city.cell)))
    .map((city) => ({ city, threat: sumStrengthNear(world, enemyUnits, city.cell, CITY_THREAT_KM) }))
    .filter((entry) => entry.threat > 0)
    .map(({ city, threat }) => ({
      goalId: goal.id, priority: goal.priority, mode: 'defend', center: city.cell, threat, target: null,
      label: `Ugrožen grad ${cityLabel(city)}`, strategic: true
    }));
}

// Bez zajednicke granice (REQ-SW-900): samo grad mete do ATTACK_REACH_KM od nase teritorije; dalji cilj se ne napada
// (nema dubokog prodora preko tudje teritorije, npr. Slovenija -> Pljevlja).
function detachedAttackSectors(world, goal, targetId, notes) {
  const reach = resolveAttackReach(world, targetId);
  const names = world.stateNames;
  const name = (names instanceof Map ? names.get(targetId) : names?.[targetId]) ?? `#${targetId}`;
  if (!reach.city) return [];
  if (!reach.reachable) {
    notes.push(`Napad na ${name}: nema zajedničke granice, najbliži grad ${cityLabel(reach.city.item)} je ${Math.round(reach.city.km)} km`
      + ` od naše teritorije (domet ${ATTACK_REACH_KM} km) - bez dubokog prodora.`);
    return [];
  }
  notes.push(`Napad: nema zajedničke granice, cilj je ${cityLabel(reach.city.item)} (${Math.round(reach.city.km)} km od naše teritorije).`);
  return cityAttackSectors(world, goal, [reach.city.item], 'Napad');
}

function goalSectors(world, goal, notes) {
  const params = goal.params ?? {};
  switch (goal.kind) {
    case 'defend_state':
      return frontSectors(world, world.ownStates, world.enemyStates, goal, 'defend', 'Front');
    case 'defend_border': {
      if (params.targetStateId) {
        const guarded = (params.protectedStateIds ?? []).length ? new Set(params.protectedStateIds.map(Number)) : world.ownStates;
        return frontSectors(world, guarded, new Set([Number(params.targetStateId)]), goal, 'defend', 'Granica');
      }
      const city = world.cities.find((entry) => entry.id === Number(params.cityId));
      if (!city) return [];
      return [{
        goalId: goal.id, priority: goal.priority, mode: 'defend', center: city.cell, target: null, label: `Zona ${cityLabel(city)}`,
        threat: sumStrengthNear(world, unitsOfStates(world, world.enemyStates), city.cell, Number(params.radiusKm) || 80)
      }];
    }
    case 'attack_state': {
      const targetId = Number(params.targetStateId);
      if (!world.enemyStates.has(targetId)) {
        notes.push(`Napad: država #${targetId} nije neprijatelj u aktivnom ratu.`);
        return [];
      }
      const percent = capturedPercent(world, goal);
      const reached = percent >= Number(params.maxTerritoryPercent);
      if (reached) notes.push(`Napad zaustavljen: zauzeto ${percent.toFixed(1)}% teritorije mete.`);
      const targetSet = new Set([targetId]);
      const sectors = frontSectors(world, world.ownStates, targetSet, goal, reached ? 'defend' : 'attack', reached ? 'Drži liniju' : 'Napad')
        .map((sector) => (reached ? sector : { ...sector, target: resolveAttackTarget(world, sector.center, targetSet) }));
      if (sectors.length || reached) return sectors;
      return detachedAttackSectors(world, goal, targetId, notes);
    }
    case 'prepare_attack': {
      // Okupljanje na granici drzave koja jos nije neprijatelj; bez mete napada sektor samo privlaci snage (REQ-SW-474).
      const targetId = Number(params.targetStateId);
      if (world.enemyStates.has(targetId)) return [];
      return frontSectors(world, world.ownStates, new Set(statesOfPower(world.confederationOf, targetId)), goal, 'attack', 'Priprema napada');
    }
    case 'capture_cities':
      return cityAttackSectors(world, goal, world.cities.filter((city) => (params.cityIds ?? []).includes(city.id)), 'Zauzmi', { first: params.first === true });
    case 'liberate': {
      // Zvanicni gradovi ownStates / ili listi iz mandata (REQ-SW-550, REQ-SW-556).
      const officialIds = (params.officialStateIds ?? []).length
        ? new Set(params.officialStateIds.map(Number))
        : world.ownStates;
      return cityAttackSectors(
        world,
        goal,
        world.cities.filter((city) => officialIds.has(Number(city.officialStateId))),
        'Oslobodi',
        { liberate: true }
      );
    }
    case 'help_ally': {
      const allyId = Number(params.allyStateId);
      const allyEnemies = new Set((world.relations.enemies[String(allyId)] ?? []).map(Number));
      return frontSectors(world, new Set([allyId]), allyEnemies, goal, 'support', 'Pomoć savezniku')
        .filter((sector) => world.isAllowed(sector.center));
    }
    case 'strategic_reserve':
      return threatenedCitySectors(world, goal);
    default:
      return [];
  }
}

function buildGoalSectors(world, goals) {
  const notes = [];
  const sectors = goals.flatMap((goal) => goalSectors(world, goal, notes));
  sectors.sort((left, right) => left.priority - right.priority || right.threat - left.threat);
  return { sectors, notes };
}

export { buildGoalSectors };
