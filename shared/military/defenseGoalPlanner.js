import { distanceKm } from './generalGeometry.js';

// Ciljevi koje ministar odbrane postavlja generalima (REQ-SW-407).
const DEFAULT_BORDER_RADIUS_KM = 80;
const GOAL_KEY_PARAMS = ['targetStateId', 'maxTerritoryPercent', 'reserveSharePercent'];

function isManaged(army) {
  return army.goals.every((goal) => goal.setBy === 'minister');
}

function enemyDistance(world, army, enemyId) {
  if (army.baseCell === null || army.baseCell === undefined) return Infinity;
  const cells = world.cities.filter((city) => city.holderStateId === enemyId).map((city) => city.cell);
  return cells.reduce((best, cell) => Math.min(best, distanceKm(world, army.baseCell, cell)), Infinity);
}

function hasOccupiedCities(world) {
  return world.cities.some((city) => city.officialStateId === world.stateId && city.holderStateId !== null && !world.ownStates.has(city.holderStateId));
}

function warGoal(world, enemyId, params) {
  if (params.attackWhenAggressor && world.aggressorAgainst.has(enemyId)) {
    return { kind: 'attack_state', params: { targetStateId: enemyId, maxTerritoryPercent: params.maxTerritoryPercent } };
  }
  return { kind: 'defend_border', params: { targetStateId: enemyId, cityId: null, radiusKm: DEFAULT_BORDER_RADIUS_KM } };
}

function sameGoals(current, desired) {
  if (current.length !== desired.length) return false;
  return current.every((goal, index) => goal.kind === desired[index].kind
    && GOAL_KEY_PARAMS.every((key) => Number(goal.params?.[key] ?? 0) === Number(desired[index].params?.[key] ?? 0)));
}

function describeGoals(world, goals) {
  return goals.map((goal) => {
    const target = goal.params.targetStateId ? ` ${world.stateNames?.get(goal.params.targetStateId) ?? goal.params.targetStateId}` : '';
    const labels = { attack_state: 'napad na', defend_border: 'odbrana granice prema', liberate: 'oslobadjanje', defend_state: 'odbrana drzave' };
    return `${labels[goal.kind] ?? goal.kind}${target}`;
  }).join(', ');
}

// Vraca { actions: [{ armyId, name, goals, reason }], notes }.
function planArmyGoals(world, params) {
  const managed = world.armies.filter(isManaged);
  if (!managed.length) return { actions: [], notes: world.armies.length ? ['Ciljeve svih vojski postavio je GM.'] : [] };
  const assigned = new Map(managed.map((army) => [army.armyId, []]));
  [...world.enemies].forEach((enemyId) => {
    const ranked = managed.map((army) => ({ army, km: enemyDistance(world, army, enemyId) })).sort((left, right) => left.km - right.km);
    assigned.get(ranked[0].army.armyId).push({ enemyId, km: ranked[0].km });
  });
  const liberateArmyId = params.liberate && hasOccupiedCities(world) ? managed[0].armyId : null;
  const actions = [];
  managed.forEach((army) => {
    const war = assigned.get(army.armyId).sort((left, right) => left.km - right.km).map(({ enemyId }) => warGoal(world, enemyId, params));
    const desired = [
      ...war.filter((goal) => goal.kind === 'defend_border'),
      ...war.filter((goal) => goal.kind === 'attack_state'),
      ...(army.armyId === liberateArmyId ? [{ kind: 'liberate', params: {} }] : []),
      { kind: 'defend_state', params: { reserveSharePercent: params.reserveSharePercent } }
    ];
    if (sameGoals(army.goals, desired)) return;
    actions.push({ armyId: army.armyId, name: army.name, goals: desired, reason: `${army.name}: ${describeGoals(world, desired)}` });
  });
  return { actions, notes: actions.length ? [] : ['Ciljevi vojski su vec u skladu sa ratovima.'] };
}

export { isManaged, planArmyGoals };
