import { distanceKm } from './generalGeometry.js';

// Ciljevi koje ministar odbrane postavlja generalima (REQ-SW-407, REQ-SW-474, REQ-SW-475).
const DEFAULT_BORDER_RADIUS_KM = 80;
const GOAL_KEY_PARAMS = ['targetStateId', 'maxTerritoryPercent', 'reserveSharePercent'];
const COUNTER_KEEP_RATIO = 1;

function isManaged(army) {
  return army.goals.every((goal) => goal.setBy === 'minister');
}

function enemyDistance(world, army, enemyId) {
  if (army.baseCell === null || army.baseCell === undefined) return Infinity;
  const cells = world.cities.filter((city) => city.holderStateId === enemyId).map((city) => city.cell);
  return cells.reduce((best, cell) => Math.min(best, distanceKm(world, army.baseCell, cell)), Infinity);
}

function occupiedCityCells(world) {
  return world.cities.filter((city) => city.officialStateId === world.stateId && city.holderStateId !== null && !world.ownStates.has(city.holderStateId))
    .map((city) => city.cell);
}

function nearestArmyTo(world, managed, cells) {
  const km = (army) => (army.baseCell === null || army.baseCell === undefined ? Infinity
    : cells.reduce((best, cell) => Math.min(best, distanceKm(world, army.baseCell, cell)), Infinity));
  return [...managed].sort((left, right) => km(left) - km(right) || left.armyId - right.armyId)[0] ?? null;
}

// Odnos vojnih poena svojih drzava prema svim neprijateljima (REQ-SW-475); bez neprijateljskih poena Infinity.
function resolveForceRatio(world) {
  const points = world.armyPoints ?? new Map();
  const sum = (ids) => [...ids].reduce((total, id) => total + (points.get(Number(id)) ?? 0), 0);
  const enemy = sum(world.enemies);
  const own = sum(world.ownStates);
  if (enemy > 0) return own / enemy;
  return own > 0 ? Infinity : 1;
}

function hasAttackGoal(army, enemyId) {
  return army.goals.some((goal) => goal.kind === 'attack_state' && Number(goal.params?.targetStateId) === Number(enemyId));
}

// Napad kada je drzava napadac ili kontranapad kada je jaca; zapoceti kontranapad traje dok je drzava bar jednako jaka.
function shouldAttack(world, army, enemyId, params, ratio) {
  if (params.attackWhenAggressor && world.aggressorAgainst.has(enemyId)) return true;
  if (!params.counterAttack) return false;
  if (ratio >= params.counterAttackPercent / 100) return true;
  return hasAttackGoal(army, enemyId) && ratio >= COUNTER_KEEP_RATIO;
}

function warGoal(world, army, enemyId, params, ratio) {
  if (shouldAttack(world, army, enemyId, params, ratio)) {
    return { kind: 'attack_state', params: { targetStateId: enemyId, maxTerritoryPercent: params.maxTerritoryPercent } };
  }
  return { kind: 'defend_border', params: { targetStateId: enemyId, cityId: null, radiusKm: DEFAULT_BORDER_RADIUS_KM } };
}

// Meta rata koji premijer priprema (REQ-SW-474), dok jos nije neprijatelj.
function resolvePreparedTarget(world, params) {
  const targetId = Number(world.warPlan?.targetId);
  if (!params.prepareForWar || !targetId || world.enemies.has(targetId) || world.ownStates.has(targetId)) return null;
  return targetId;
}

function sameGoals(current, desired) {
  if (current.length !== desired.length) return false;
  return current.every((goal, index) => goal.kind === desired[index].kind
    && GOAL_KEY_PARAMS.every((key) => Number(goal.params?.[key] ?? 0) === Number(desired[index].params?.[key] ?? 0)));
}

function describeGoals(world, goals) {
  return goals.map((goal) => {
    const target = goal.params.targetStateId ? ` ${world.stateNames?.get(goal.params.targetStateId) ?? goal.params.targetStateId}` : '';
    const labels = {
      attack_state: 'napad na', defend_border: 'odbrana granice prema', liberate: 'oslobadjanje', defend_state: 'odbrana drzave',
      prepare_attack: 'priprema napada na'
    };
    return `${labels[goal.kind] ?? goal.kind}${target}`;
  }).join(', ');
}

function ratioNote(world, ratio, params) {
  if (!world.enemies.size) return [];
  const text = Number.isFinite(ratio) ? `${Math.round(ratio * 100)}%` : 'neprijatelj bez vojske';
  return [`Snaga prema neprijateljima: ${text}${params.counterAttack ? ` (kontranapad od ${params.counterAttackPercent}%)` : ''}.`];
}

// Vraca { actions: [{ armyId, name, goals, reason }], notes }.
function planArmyGoals(world, params) {
  const managed = world.armies.filter(isManaged);
  if (!managed.length) return { actions: [], notes: world.armies.length ? ['Ciljeve svih vojski postavio je GM.'] : [] };
  const ratio = resolveForceRatio(world);
  const assigned = new Map(managed.map((army) => [army.armyId, []]));
  [...world.enemies].forEach((enemyId) => {
    const ranked = managed.map((army) => ({ army, km: enemyDistance(world, army, enemyId) })).sort((left, right) => left.km - right.km);
    assigned.get(ranked[0].army.armyId).push({ enemyId, km: ranked[0].km });
  });
  const occupied = params.liberate ? occupiedCityCells(world) : [];
  const liberateArmyId = occupied.length ? nearestArmyTo(world, managed, occupied).armyId : null;
  const preparedId = resolvePreparedTarget(world, params);
  const prepareArmyId = preparedId ? [...managed].sort((left, right) => enemyDistance(world, left, preparedId) - enemyDistance(world, right, preparedId))[0].armyId : null;
  const actions = [];
  managed.forEach((army) => {
    const war = assigned.get(army.armyId).sort((left, right) => left.km - right.km).map(({ enemyId }) => warGoal(world, army, enemyId, params, ratio));
    const desired = [
      ...war.filter((goal) => goal.kind === 'defend_border'),
      ...war.filter((goal) => goal.kind === 'attack_state'),
      ...(army.armyId === prepareArmyId ? [{ kind: 'prepare_attack', params: { targetStateId: preparedId } }] : []),
      ...(army.armyId === liberateArmyId ? [{ kind: 'liberate', params: {} }] : []),
      { kind: 'defend_state', params: { reserveSharePercent: params.reserveSharePercent } }
    ];
    if (sameGoals(army.goals, desired)) return;
    actions.push({ armyId: army.armyId, name: army.name, goals: desired, reason: `${army.name}: ${describeGoals(world, desired)}` });
  });
  const notes = ratioNote(world, ratio, params);
  return { actions, notes: actions.length ? notes : [...notes, 'Ciljevi vojski su vec u skladu sa ratovima.'] };
}

export { isManaged, planArmyGoals, resolveForceRatio };
