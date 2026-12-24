import { planPeaceAirDeployment, planWarAirRebase } from './generalAirPlanner.js';
import { resolveEffectiveGoals } from './generalGoals.js';
import { isSameGeneralOrder, resolveFreeBlocks, toUnitBlocks } from './generalBlocks.js';
import { distanceKm, sumStrengthNear, THREAT_RADIUS_KM } from './generalGeometry.js';
import { buildGoalSectors } from './generalSectorPlanner.js';
import { planBattles } from './generalBattlePlanner.js';
import { planPeaceDeployment } from './generalPeacePlanner.js';
import { planGuerrillaMoves } from './generalGuerrillaPlanner.js';
import { planInsurgentMoves } from './generalInsurgentPlanner.js';
import { splitInternalSecurity } from './generalInternalSecurity.js';
import { unrestNote } from './generalMemberUnrest.js';
import { rebalanceNote } from './generalDistrictRebalance.js';
import { ARRIVED_KM, assignSectors, moveAction } from './generalSectorAssign.js';
import { unPeaceOrders } from './unPeacePlanner.js';
import { idleWarOrders } from './generalWarIdle.js';
import { warRearOrders } from './generalWarRearDeploy.js';

// general.moveFight (REQ-SW-392..394, REQ-SW-559): bitke, rezerva, dodjela sektorima i avijacija.

// already: snaga vec izdvojena iz rezerve (unutrasnja sigurnost KF, REQ-SW-866).
function splitReserve(world, pool, share, already = 0) {
  const ground = pool.filter((block) => block.kind === 'ground');
  const total = ground.reduce((sum, block) => sum + block.strength, 0) + already;
  const goal = total * share - already;
  const reserve = [];
  let kept = 0;
  const byBase = world.baseCell === null ? [] : [...ground].sort((left, right) => distanceKm(world, left.cell, world.baseCell) - distanceKm(world, right.cell, world.baseCell));
  for (const block of byBase) {
    if (kept + block.strength > goal) continue;
    reserve.push(block);
    kept += block.strength;
  }
  reserve.forEach((block) => pool.splice(pool.indexOf(block), 1));
  return reserve;
}

function reserveOrders(world, reserve) {
  if (world.baseCell === null) return [];
  return reserve.filter((block) => distanceKm(world, block.cell, world.baseCell) > ARRIVED_KM)
    .map((block) => moveAction(block, world.baseCell, 'Rezerva: povratak u bazni grad'));
}

function peaceOrders(world, pool, goals, notes) {
  const activeIds = new Set(pool.flatMap((block) => block.unitIds));
  const formationExtra = resolveFreeBlocks(world, { includeFormation: true })
    .filter((block) => block.zone === 'formation' && !block.unitIds.some((id) => activeIds.has(id)));
  const combined = toUnitBlocks(world, pool.concat(formationExtra));
  const { assignments, sectors, districts = [], airDefense, unrest = [], unassigned, rebalance = [], formationSectors = 0 } = planPeaceDeployment(world, combined, goals);
  const units = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const actions = assignments.flatMap(({ block, sector }) => {
    const payload = { type: 'garrison', targetCityId: sector.cityId };
    if (isSameGeneralOrder(block.unitIds.map((id) => units.get(id)), payload)) return [];
    const formation = block.zone === 'formation' ? ' (rezervni sastav)' : '';
    return [{ groupId: block.id, unitIds: block.unitIds, payload, reason: `${sector.label}: mirnodopski raspored${formation}` }];
  });
  if (!sectors.length) notes.push('Mir: nema svojih gradova za garnizon.');
  const covered = sectors.filter(({ count }) => count > 0);
  const unitCount = covered.reduce((sum, { count }) => sum + count, 0);
  const reserveCount = assignments.filter(({ block }) => block.zone === 'formation').length;
  const priorities = new Set(covered.flatMap(({ reasons }) => reasons));
  notes.push(
    `Mir: raspored po gradovima ${covered.length}/${sectors.length}; ${unitCount} jedinica pojedinačno`
    + ` (rezervni sastav: ${reserveCount} blokova); zadržano ${assignments.length - actions.length}, novih naloga ${actions.length}`
    + `; bez dostupnog grada ${unassigned}.`
  );
  if (airDefense?.assignments.length) {
    notes.push(`PVO po cijeloj zemlji (nezavisno od KoV): ${airDefense.assignments.length} bataljona u ${airDefense.covered} gradova.`);
  }
  if (districts.length) {
    const hqs = districts.map(({ hq, units: count }) => `${hq.label} (${count})`).join(', ');
    notes.push(`Vojni okruzi: ${districts.length}; sjedišta i broj jedinica: ${hqs}.`);
  }
  if (formationSectors) {
    notes.push(`Teritorijalne zone formacija: ${formationSectors} povezanih sektora brigada.`);
  }
  const unrestLine = unrestNote(unrest);
  if (unrestLine) notes.push(unrestLine);
  const rebalanceLine = rebalanceNote(rebalance);
  if (rebalanceLine) notes.push(rebalanceLine);
  if (covered.length) {
    const names = covered.slice(0, 8).map(({ label }) => label).join(', ');
    notes.push(`Gradovi sa planiranim garnizonom: ${names}${covered.length > 8 ? '…' : ''}.`);
  }
  notes.push(priorities.size
    ? `Granična prednost: ${[...priorities].join(', ')}.`
    : 'Granična prednost: nijedna.');
  const airPlan = planPeaceAirDeployment(world, combined);
  notes.push(...airPlan.notes);
  return actions.concat(airPlan.actions);
}

function planMoveFight(world, params) {
  // Vlada u egzilu: gerila izbjegava bitke umjesto rasporeda po sektorima (REQ-SW-701).
  if (world.guerrilla) return planGuerrillaMoves(world, params);
  // Ustanicka drzava u ratu iz ustanka: pokriva gradove, izbjegava velike bitke (REQ-SW-882).
  if (world.insurgency && world.enemyStates.size > 0) return planInsurgentMoves(world, params);
  const goals = resolveEffectiveGoals(world.goals);
  const pool = resolveFreeBlocks(world);
  const freeIds = new Set(pool.flatMap((block) => block.unitIds));
  const fixedUnits = world.armyUnits.filter((unit) => unit.cell !== null && unit.zone === 'active' && !freeIds.has(unit.id));
  const battlePlan = planBattles(world, pool, params);
  const defendGoal = goals.find((goal) => goal.kind === 'defend_state');
  const atWar = world.enemyStates.size > 0;
  const atPeace = !atWar && params.peaceBorderWatch !== false;
  const sectorGoals = atPeace ? goals.filter((goal) => goal.kind !== 'prepare_attack') : goals;
  const { sectors, notes } = buildGoalSectors(world, sectorGoals);
  // Rat bez fronta i bez dosezne mete (REQ-SW-903): bez rezerve u baznom gradu, cijela vojska drzi garnizone teritorije.
  const noFront = atWar && !sectors.length && !world.isUn && params.peaceBorderWatch !== false;
  const share = atPeace || noFront ? 0 : (defendGoal?.params?.reserveSharePercent ?? params.reserveSharePercent) / 100;
  const security = splitInternalSecurity(world, pool, share);
  const reserve = splitReserve(world, pool, share, security.strength);
  const strategic = sectors.filter((sector) => sector.strategic);
  const regular = sectors.filter((sector) => !sector.strategic);
  notes.push(...security.notes);
  const total = pool.concat(reserve).filter((block) => block.kind === 'ground').reduce((sum, block) => sum + block.strength, 0);
  const helpGoal = goals.find((goal) => goal.kind === 'help_ally');
  const helpCap = helpGoal ? total * (Number(helpGoal.params.sharePercent) || 0) / 100 : 0;
  const shortages = [];
  const actions = [
    ...battlePlan.actions,
    ...security.actions,
    ...assignSectors(world, strategic, reserve, params, { helpCap: 0, fixedUnits, shortages }),
    ...assignSectors(world, regular, pool, params, { helpCap, fixedUnits, shortages }),
    ...reserveOrders(world, reserve)
  ];
  // UN u miru: tampon na zaristima umjesto teritorijalnog garnizona (REQ-SW-818).
  if (!sectors.length && atPeace) actions.push(...(world.isUn ? unPeaceOrders(world, pool, notes) : peaceOrders(world, pool, goals, notes)));
  if (noFront) {
    notes.push('Rat bez fronta: nema zajedničke granice ni dosezne mete, jedinice drže garnizone svoje teritorije.');
    actions.push(...peaceOrders(world, pool, goals, notes));
  }
  // U ratu pozadina drzi teritorijalne sektore formacija (Issue #690), pa tek onda staje bez zadatka.
  if (atWar && !world.isUn && !noFront) {
    const leftover = pool.filter((block) => !actions.some((action) => (action.unitIds ?? []).includes(block.unitIds[0])));
    actions.push(...warRearOrders(world, leftover, goals, notes));
  }
  // Preostali slobodni blokovi (bez rezerve i unutrasnje sigurnosti) sa zastarjelim nalogom (REQ-SW-903).
  if (atWar && !world.isUn) actions.push(...idleWarOrders(world, pool, actions));
  if (sectors.length) {
    const airPlan = planWarAirRebase(world, pool, regular);
    actions.push(...airPlan.actions);
    notes.push(...airPlan.notes);
  }
  const shortageNote = shortages.length ? [`Sektora bez dovoljno snaga: ${shortages.length} (${shortages.slice(0, 3).join('; ')})`] : [];
  return { actions, notes: [...battlePlan.notes, ...notes, ...shortageNote], sectors };
}

function hasSectorDeficit(world, defenseFactor) {
  const { sectors } = buildGoalSectors(world, resolveEffectiveGoals(world.goals));
  const active = world.armyUnits.filter((unit) => unit.zone === 'active' && unit.cell !== null);
  const need = sectors.filter((sector) => sector.mode === 'defend')
    .reduce((sum, sector) => sum + Math.max(0, sector.threat * defenseFactor - sumStrengthNear(world, active, sector.center, THREAT_RADIUS_KM)), 0);
  const free = resolveFreeBlocks(world).filter((block) => block.kind === 'ground').reduce((sum, block) => sum + block.strength, 0);
  return need > free;
}

export { hasSectorDeficit, planMoveFight };
