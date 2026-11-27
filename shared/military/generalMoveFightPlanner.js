import { planPeaceAirDeployment, planWarAirRebase } from './generalAirPlanner.js';
import { resolveEffectiveGoals } from './generalGoals.js';
import { resolveFreeBlocks } from './generalBlocks.js';
import { distanceKm, sumStrengthNear, THREAT_RADIUS_KM } from './generalGeometry.js';
import { buildGoalSectors } from './generalSectorPlanner.js';
import { planBattles } from './generalBattlePlanner.js';
import { planPeaceDeployment } from './generalPeacePlanner.js';
import { planGuerrillaMoves } from './generalGuerrillaPlanner.js';
import { ARRIVED_KM, assignSectors, moveAction } from './generalSectorAssign.js';

// general.moveFight (REQ-SW-392..394, REQ-SW-559): bitke, rezerva, dodjela sektorima i avijacija.

function peaceDeployAction(block, sector, reason) {
  if (block.zone === 'formation') {
    return {
      groupId: block.id,
      unitIds: block.unitIds,
      payload: { type: 'garrison', targetCityId: sector.cityId },
      reason: `${reason} (rezervni sastav)`
    };
  }
  return moveAction(block, sector.center, reason);
}

function splitReserve(world, pool, share) {
  const ground = pool.filter((block) => block.kind === 'ground');
  const total = ground.reduce((sum, block) => sum + block.strength, 0);
  const goal = total * share;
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

function peaceOrders(world, pool, params, notes) {
  if (world.enemyStates.size > 0 || params.peaceBorderWatch === false) return [];
  const activeIds = new Set(pool.flatMap((block) => block.unitIds));
  const formationExtra = resolveFreeBlocks(world, { includeFormation: true })
    .filter((block) => block.zone === 'formation' && !block.unitIds.some((id) => activeIds.has(id)));
  const combined = pool.concat(formationExtra);
  const { assignments, sectors } = planPeaceDeployment(world, combined);
  const actions = [];
  if (!sectors.length) notes.push('Mir: nema svojih gradova za raspored.');
  else if (!assignments.length) notes.push('Mir: nema slobodnih kopnenih jedinica za raspored po gradovima.');
  else {
    const covered = sectors.filter((sector) => sector.count > 0).map((sector) => sector.label);
    const reserveCount = assignments.filter(({ block }) => block.zone === 'formation').length;
    notes.push(
      `Mir: raspored po gradovima (${covered.length}/${sectors.length}): ${covered.slice(0, 8).join(', ')}${covered.length > 8 ? '…' : ''};`
      + ` jedinica: ${assignments.length}${reserveCount ? ` (rezervni sastav: ${reserveCount})` : ''}.`
    );
    actions.push(...assignments.filter(({ block, sector }) => distanceKm(world, block.cell, sector.center) > ARRIVED_KM)
      .map(({ block, sector }) => peaceDeployAction(block, sector, `${sector.label}: mirnodopski raspored`)));
  }
  const airPlan = planPeaceAirDeployment(world, combined);
  notes.push(...airPlan.notes);
  actions.push(...airPlan.actions);
  return actions;
}

function planMoveFight(world, params) {
  // Vlada u egzilu: gerila izbjegava bitke umjesto rasporeda po sektorima (REQ-SW-701).
  if (world.guerrilla) return planGuerrillaMoves(world, params);
  const goals = resolveEffectiveGoals(world.goals);
  const pool = resolveFreeBlocks(world);
  const freeIds = new Set(pool.flatMap((block) => block.unitIds));
  const fixedUnits = world.armyUnits.filter((unit) => unit.cell !== null && unit.zone === 'active' && !freeIds.has(unit.id));
  const battlePlan = planBattles(world, pool, params);
  const defendGoal = goals.find((goal) => goal.kind === 'defend_state');
  const atPeace = world.enemyStates.size === 0 && params.peaceBorderWatch !== false;
  const share = atPeace ? 0 : (defendGoal?.params?.reserveSharePercent ?? params.reserveSharePercent) / 100;
  const reserve = splitReserve(world, pool, share);
  const { sectors, notes } = buildGoalSectors(world, goals);
  const strategic = sectors.filter((sector) => sector.strategic);
  const regular = sectors.filter((sector) => !sector.strategic);
  const total = pool.concat(reserve).filter((block) => block.kind === 'ground').reduce((sum, block) => sum + block.strength, 0);
  const helpGoal = goals.find((goal) => goal.kind === 'help_ally');
  const helpCap = helpGoal ? total * (Number(helpGoal.params.sharePercent) || 0) / 100 : 0;
  const shortages = [];
  const actions = [
    ...battlePlan.actions,
    ...assignSectors(world, strategic, reserve, params, { helpCap: 0, fixedUnits, shortages }),
    ...assignSectors(world, regular, pool, params, { helpCap, fixedUnits, shortages }),
    ...reserveOrders(world, reserve)
  ];
  if (!sectors.length) actions.push(...peaceOrders(world, pool, params, notes));
  else {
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
