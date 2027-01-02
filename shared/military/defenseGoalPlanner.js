import { statesOfPower, sumPowerPoints } from '../diplomacy/neighborPowers.js';
import { priorityCaptureGoal, withClaimCaptures } from './claimGoalPlanner.js';
import { resolveAttackReach } from './generalAttackReach.js';
import { distanceKm } from './generalGeometry.js';
import { borderGoal, capOffensives, enemyBlocIds } from './defenseOffensivePolicy.js';

// Ciljevi koje ministar odbrane postavlja generalima (REQ-SW-407, REQ-SW-474, REQ-SW-475, REQ-SW-901).
const GOAL_KEY_PARAMS = ['targetStateId', 'maxTerritoryPercent', 'reserveSharePercent', 'first'];
const COUNTER_KEEP_RATIO = 1;

// Ministar preuzima vojsku: prazni ciljevi, ili samo GM mirnodopski defend_state (REQ-SW-559).
function isManaged(army) {
  if (!army.goals.length) return true;
  if (army.goals.every((goal) => goal.setBy === 'minister')) return true;
  return army.goals.every((goal) => goal.setBy === 'gm' && goal.kind === 'defend_state');
}

function forceRatioVersus(world, enemyId) {
  const own = sumPowerPoints(world.armyPoints, world.ownStates, world.confederationOf);
  const bloc = enemyBlocIds(world, enemyId);
  const enemyPoints = sumPowerPoints(world.armyPoints, bloc, world.confederationOf);
  const points = enemyPoints > 0 ? own / enemyPoints : (own > 0 ? Infinity : 1);
  if (!world.armyPersonnel) return points;
  const ownMen = [...world.ownStates].reduce((total, id) => total + (world.armyPersonnel.get(Number(id)) ?? 0), 0);
  const enemyMen = bloc.reduce((total, id) => total + (world.armyPersonnel.get(id) ?? 0), 0);
  const personnel = enemyMen > 0 ? ownMen / enemyMen : (ownMen > 0 ? Infinity : 1);
  return Math.min(points, personnel);
}

function enemyDistance(world, army, enemyId) {
  if (army.baseCell === null || army.baseCell === undefined) return Infinity;
  const holders = new Set(statesOfPower(world.confederationOf, enemyId));
  const cells = world.cities.filter((city) => holders.has(city.holderStateId)).map((city) => city.cell);
  return cells.reduce((best, cell) => Math.min(best, distanceKm(world, army.baseCell, cell)), Infinity);
}

function occupiedCityCells(world) {
  // Zvanicna teritorija nase drzave ili clanice (konfederacija) pod neprijateljskim holderom.
  return world.cities.filter((city) => world.ownStates.has(city.officialStateId)
    && city.holderStateId !== null
    && !world.ownStates.has(city.holderStateId))
    .map((city) => city.cell);
}

function nearestArmyTo(world, managed, cells) {
  const km = (army) => (army.baseCell === null || army.baseCell === undefined ? Infinity
    : cells.reduce((best, cell) => Math.min(best, distanceKm(world, army.baseCell, cell)), Infinity));
  return [...managed].sort((left, right) => km(left) - km(right) || left.armyId - right.armyId)[0] ?? null;
}

// Ljudstvo je po državi, a poeni konfederacije već sadrže članice (REQ-SW-1520).
function ratioOf(world, values, confederationOf = null) {
  const enemy = sumPowerPoints(values, world.enemies, confederationOf);
  const own = sumPowerPoints(values, world.ownStates, confederationOf);
  if (enemy > 0) return own / enemy;
  return own > 0 ? Infinity : 1;
}

// Odnos svojih drzava prema svim neprijateljima po vojnim poenima (REQ-SW-475) i po ljudstvu (REQ-SW-505);
// bez neprijateljske vojske Infinity. Bez podataka o ljudstvu vazi samo odnos poena.
function resolveForceRatios(world) {
  const points = ratioOf(world, world.armyPoints ?? new Map(), world.confederationOf);
  const personnel = world.armyPersonnel ? ratioOf(world, world.armyPersonnel) : null;
  return { points, personnel, combined: personnel === null ? points : Math.min(points, personnel) };
}

// Odnos za odluku o napadu: slabiji od odnosa poena i ljudstva (napada se kada je drzava jaca po oba).
function resolveForceRatio(world) {
  return resolveForceRatios(world).combined;
}

function hasAttackGoal(army, enemyId) {
  return army.goals.some((goal) => goal.kind === 'attack_state' && Number(goal.params?.targetStateId) === Number(enemyId));
}

// Napad kada je drzava napadac ili kontranapad vs tog neprijatelja; zapoceti kontranapad traje dok je bar jednako jaka.
function shouldAttack(world, army, enemyId, params, ratioVsEnemy) {
  if (params.attackWhenAggressor && world.aggressorAgainst.has(enemyId)) return true;
  if (!params.counterAttack) return false;
  if (ratioVsEnemy >= params.counterAttackPercent / 100) return true;
  return hasAttackGoal(army, enemyId) && ratioVsEnemy >= COUNTER_KEEP_RATIO;
}

// defensiveOnly: clanica KF samo brani granicu (REQ-SW-753); napad samo na dosezan neprijatelj (REQ-SW-901).
function warGoal(world, army, enemyId, params) {
  const ratioVsEnemy = forceRatioVersus(world, enemyId);
  if (!params.defensiveOnly && shouldAttack(world, army, enemyId, params, ratioVsEnemy) && resolveAttackReach(world, enemyId).reachable) {
    return { kind: 'attack_state', params: { targetStateId: enemyId, maxTerritoryPercent: params.maxTerritoryPercent } };
  }
  return borderGoal(enemyId);
}

// Raspodjela neprijatelja: najblizi frontovi prvi, zatim vojska sa manje zadataka u blizini (REQ-SW-559).
function assignEnemiesToArmies(world, managed) {
  const assigned = new Map(managed.map((army) => [army.armyId, []]));
  const jobs = [...world.enemies].map((enemyId) => {
    const ranked = managed
      .map((army) => ({ army, km: enemyDistance(world, army, enemyId) }))
      .sort((left, right) => left.km - right.km || left.army.armyId - right.army.armyId);
    return { enemyId, ranked };
  }).sort((left, right) => left.ranked[0].km - right.ranked[0].km || left.enemyId - right.enemyId);

  jobs.forEach(({ enemyId, ranked }) => {
    const nearestKm = ranked[0].km;
    const pool = ranked.filter((entry) => entry.km <= nearestKm * 1.5 + 80);
    pool.sort((left, right) => assigned.get(left.army.armyId).length - assigned.get(right.army.armyId).length
      || left.km - right.km
      || left.army.armyId - right.army.armyId);
    const pick = pool[0];
    assigned.get(pick.army.armyId).push({ enemyId, km: pick.km });
  });
  return assigned;
}

// Meta rata koji premijer priprema (REQ-SW-474), dok jos nije neprijatelj.
// goalBias (REQ-SW-686): ne priprema napad na drzavu koju nacionalni cilj stiti (npr. BiH uz unify_with RS).
function resolvePreparedTarget(world, params, goalBias = null) {
  const targetId = Number(world.warPlan?.targetId);
  if (!params.prepareForWar || !targetId || world.enemies.has(targetId) || world.ownStates.has(targetId)) return null;
  if (goalBias?.avoidAggressionIds?.has(Number(targetId))) return null;
  return targetId;
}

const cityIdsKey = (goal) => [...(goal.params?.cityIds ?? [])].map(Number).sort((left, right) => left - right).join(',');

function sameGoals(current, desired) {
  if (current.length !== desired.length) return false;
  return current.every((goal, index) => goal.kind === desired[index].kind
    && GOAL_KEY_PARAMS.every((key) => Number(goal.params?.[key] ?? 0) === Number(desired[index].params?.[key] ?? 0))
    && cityIdsKey(goal) === cityIdsKey(desired[index]));
}

function describeGoals(world, goals) {
  return goals.map((goal) => {
    const target = goal.params.targetStateId ? ` ${world.stateNames?.get(goal.params.targetStateId) ?? goal.params.targetStateId}` : '';
    const labels = {
      attack_state: 'napad na', defend_border: 'odbrana granice prema', liberate: 'oslobadjanje', defend_state: 'odbrana države',
      prepare_attack: 'priprema napada na', capture_cities: 'zauzimanje traženih gradova'
    };
    const cities = goal.kind === 'capture_cities'
      ? ` (${goal.params.cityIds.map((id) => world.cities.find((city) => Number(city.id) === Number(id))?.name ?? id).join(', ')})`
      : '';
    return `${labels[goal.kind] ?? goal.kind}${target}${cities}`;
  }).join(', ');
}

function percentText(ratio) {
  return Number.isFinite(ratio) ? `${Math.round(ratio * 100)}%` : 'neprijatelj bez vojske';
}

function ratioNote(world, params) {
  if (!world.enemies.size) return [];
  const ratios = resolveForceRatios(world);
  const parts = ratios.personnel === null ? percentText(ratios.points)
    : `poeni ${percentText(ratios.points)}, ljudstvo ${percentText(ratios.personnel)}`;
  return [`Snaga prema neprijateljima: ${parts}${params.counterAttack ? ` (kontranapad od ${params.counterAttackPercent}% po oba)` : ''}.`];
}

// Vraca { actions: [{ armyId, name, goals, reason }], notes }.
function planArmyGoals(world, params, goalBias = null) {
  const managed = world.armies.filter(isManaged);
  if (!managed.length) return { actions: [], notes: world.armies.length ? ['Ciljeve svih vojski postavio je GM.'] : [] };
  const assigned = assignEnemiesToArmies(world, managed);
  const occupied = params.liberate ? occupiedCityCells(world) : [];
  const liberateArmyId = occupied.length ? nearestArmyTo(world, managed, occupied).armyId : null;
  const preparedId = params.defensiveOnly ? null : resolvePreparedTarget(world, params, goalBias);
  const prepareArmyId = preparedId ? [...managed].sort((left, right) => enemyDistance(world, left, preparedId) - enemyDistance(world, right, preparedId))[0].armyId : null;
  const actions = [];
  managed.forEach((army) => {
    const war = capOffensives(
      assigned.get(army.armyId).sort((left, right) => left.km - right.km).map(({ enemyId }) => warGoal(world, army, enemyId, params)),
      { isOngoing: (goal) => hasAttackGoal(army, goal.params.targetStateId), ratioOf: (goal) => forceRatioVersus(world, goal.params.targetStateId) }
    );
    // Oslobadjanje zvanicne teritorije ima prioritet nad osvajanje nove (REQ-SW-550).
    // Teritorijalne pretenzije (REQ-SW-711): trazeni gradovi neprijatelja idu ispred napada na njega.
    const attackGoals = war.filter((goal) => goal.kind === 'attack_state');
    // Povratak izgubljenog i oslobadjanje sunarodnika poslije ustanka idu prije svih drugih napada (REQ-SW-770).
    // Formacija clanice KF ne napada, ali vraca te gradove kada bi inace napala (revansizam, REQ-SW-804).
    const captureFrom = params.defensiveOnly
      ? war.filter((goal) => shouldAttack(world, army, goal.params.targetStateId, params, forceRatioVersus(world, goal.params.targetStateId)))
      : attackGoals;
    const priority = priorityCaptureGoal(world, captureFrom, goalBias?.priorityCityIds);
    const prioritized = new Set(priority?.params.cityIds);
    const claims = [...(goalBias?.captureCityIds ?? [])].filter((id) => !prioritized.has(Number(id)));
    const attacks = withClaimCaptures(world, attackGoals, claims);
    const desired = [
      ...war.filter((goal) => goal.kind === 'defend_border'),
      ...(priority ? [priority] : []),
      ...(army.armyId === liberateArmyId ? [{ kind: 'liberate', params: {} }] : []),
      ...attacks,
      ...(army.armyId === prepareArmyId ? [{ kind: 'prepare_attack', params: { targetStateId: preparedId } }] : []),
      { kind: 'defend_state', params: { reserveSharePercent: params.reserveSharePercent } }
    ];
    if (sameGoals(army.goals, desired)) return;
    actions.push({ armyId: army.armyId, name: army.name, goals: desired, reason: `${army.name}: ${describeGoals(world, desired)}` });
  });
  const notes = ratioNote(world, params);
  return { actions, notes: actions.length ? notes : [...notes, 'Ciljevi vojski su već u skladu sa ratovima.'] };
}

export { assignEnemiesToArmies, forceRatioVersus, isManaged, planArmyGoals, resolveForceRatio, resolveForceRatios };
