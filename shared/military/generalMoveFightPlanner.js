import { resolveEffectiveGoals } from './generalGoals.js';
import { resolveFreeBlocks } from './generalBlocks.js';
import { distanceKm, nearestBy, sumStrengthNear, THREAT_RADIUS_KM } from './generalGeometry.js';
import { buildGoalSectors } from './generalSectorPlanner.js';
import { planBattles } from './generalBattlePlanner.js';
import { planPeaceDeployment } from './generalPeacePlanner.js';

// general.moveFight (REQ-SW-392..394): bitke, rezerva, dodjela sektorima po prioritetu i avijacija.
// Vraca { actions: [{ groupId, unitIds, payload, reason }], notes, sectors }.
const ARRIVED_KM = 15;

function moveAction(block, cell, reason) {
  return { groupId: block.id, unitIds: block.unitIds, payload: { type: 'move', targetCell: cell }, reason };
}

function attackAction(block, target, reason) {
  const payload = target.cityId ? { type: 'attack', targetCityId: target.cityId } : { type: 'attack', targetCell: target.cell };
  return { groupId: block.id, unitIds: block.unitIds, payload, reason };
}

function splitReserve(world, pool, share) {
  const ground = pool.filter((block) => block.kind === 'ground');
  const total = ground.reduce((sum, block) => sum + block.strength, 0);
  const goal = total * share;
  const reserve = [];
  let kept = 0;
  const byBase = world.baseCell === null ? [] : [...ground].sort((left, right) => distanceKm(world, left.cell, world.baseCell) - distanceKm(world, right.cell, world.baseCell));
  // Blok ulazi u rezervu samo ako ne prelazi udio (jedina jedinica ne ostaje u rezervi kod udjela 20%).
  for (const block of byBase) {
    if (kept + block.strength > goal) continue;
    reserve.push(block);
    kept += block.strength;
  }
  reserve.forEach((block) => pool.splice(pool.indexOf(block), 1));
  return reserve;
}

function pickNearest(world, pool, cell) {
  const found = nearestBy(world, cell, pool.filter((block) => block.kind === 'ground'));
  if (!found) return null;
  pool.splice(pool.indexOf(found.item), 1);
  return found.item;
}

function sectorOrders(world, sector, blocks, present, params) {
  const enough = present + blocks.reduce((sum, block) => sum + block.strength, 0) >= sector.threat * params.attackSuperiority;
  return blocks.map((block) => {
    if (sector.mode === 'attack' && sector.target && enough) {
      return attackAction(block, sector.target, `${sector.label}: nadmoc ${params.attackSuperiority}x postignuta, napad`);
    }
    if (distanceKm(world, block.cell, sector.center) <= ARRIVED_KM) return null;
    const why = sector.mode === 'attack' ? 'okupljanje za napad (nema nadmoci)' : `prijetnja ${Math.round(sector.threat)}`;
    return moveAction(block, sector.center, `${sector.label}: ${why}`);
  }).filter(Boolean);
}

// fixedUnits: jedinice vojske koje general ne pomjera (rucna naredjenja, bitke), racunaju se kao prisutne.
function assignSectors(world, sectors, pool, params, { helpCap, fixedUnits, shortages }) {
  const actions = [];
  let helpUsed = 0;
  for (const sector of sectors) {
    const present = sumStrengthNear(world, fixedUnits, sector.center, THREAT_RADIUS_KM);
    const factor = sector.mode === 'attack' ? params.attackSuperiority : params.defenseFactor;
    let need = sector.threat * factor - present;
    if (sector.mode === 'attack' && sector.threat <= 0) need = Math.max(need, 1);
    const assigned = [];
    while (need > 0) {
      if (sector.mode === 'support' && helpUsed >= helpCap) break;
      const block = pickNearest(world, pool, sector.center);
      if (!block) break;
      assigned.push(block);
      need -= block.strength;
      if (sector.mode === 'support') helpUsed += block.strength;
    }
    if (need > 0) shortages.push(`${sector.label}: nedostaje snage ${Math.round(need)}`);
    actions.push(...sectorOrders(world, sector, assigned, present, params));
  }
  return actions;
}

function reserveOrders(world, reserve) {
  if (world.baseCell === null) return [];
  return reserve.filter((block) => distanceKm(world, block.cell, world.baseCell) > ARRIVED_KM)
    .map((block) => moveAction(block, world.baseCell, 'Rezerva: povratak u bazni grad'));
}

function airRebaseOrders(world, pool, mainSector) {
  if (!mainSector) return [];
  const bases = [
    ...world.cities.filter((city) => world.ownStates.has(world.holderByCell.get(city.cell))).map((city) => ({ cell: city.cell, payload: { targetCityId: city.id }, name: city.name })),
    ...world.airBases.filter((base) => world.ownStates.has(world.holderByCell.get(base.cell))).map((base) => ({ cell: base.cell, payload: { targetBaseId: base.id }, name: `baza #${base.id}` }))
  ];
  const best = nearestBy(world, mainSector.center, bases);
  if (!best) return [];
  return pool.filter((block) => block.kind === 'air'
    && distanceKm(world, block.cell, mainSector.center) > world.rules.airBaseRadiusKm
    && distanceKm(world, block.cell, best.item.cell) > ARRIVED_KM)
    .map((block) => ({
      groupId: block.id, unitIds: block.unitIds, payload: { type: 'rebase', ...best.item.payload },
      reason: `Avijacija u ${best.item.name}, najblize sektoru ${mainSector.label}`
    }));
}

// U miru (nema neprijatelja ni sektora) slobodne jedinice idu na granice; vec stigle se ne pomjeraju.
function peaceOrders(world, pool, params, notes) {
  if (world.enemyStates.size > 0 || params.peaceBorderWatch === false) return [];
  const { assignments, sectors } = planPeaceDeployment(world, pool);
  if (!sectors.length) return [];
  if (!assignments.length) {
    notes.push('Mir: nema slobodnih jedinica za granice.');
    return [];
  }
  notes.push(`Mir: granice ${sectors.map((sector) => sector.label).join(', ')}; rasporedjeno jedinica: ${assignments.length}.`);
  return assignments.filter(({ block, sector }) => distanceKm(world, block.cell, sector.center) > ARRIVED_KM)
    .map(({ block, sector }) => moveAction(block, sector.center, `${sector.label}: mirnodopsko obezbjedjenje granice`));
}

function planMoveFight(world, params) {
  const goals = resolveEffectiveGoals(world.goals);
  const pool = resolveFreeBlocks(world);
  const freeIds = new Set(pool.flatMap((block) => block.unitIds));
  const fixedUnits = world.armyUnits.filter((unit) => unit.cell !== null && unit.zone === 'active' && !freeIds.has(unit.id));
  const battlePlan = planBattles(world, pool, params);
  const defendGoal = goals.find((goal) => goal.kind === 'defend_state');
  const share = (defendGoal?.params?.reserveSharePercent ?? params.reserveSharePercent) / 100;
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
  const mainSector = regular.filter((sector) => sector.mode !== 'support').sort((left, right) => right.threat - left.threat)[0] ?? null;
  actions.push(...airRebaseOrders(world, pool, mainSector));
  const shortageNote = shortages.length ? [`Sektora bez dovoljno snaga: ${shortages.length} (${shortages.slice(0, 3).join('; ')})`] : [];
  return { actions, notes: [...battlePlan.notes, ...notes, ...shortageNote], sectors };
}

// Manjak: zbir potreba sektora veci od slobodne aktivne snage (aktivira rezervni sastav, REQ-SW-398).
function hasSectorDeficit(world, defenseFactor) {
  const { sectors } = buildGoalSectors(world, resolveEffectiveGoals(world.goals));
  const active = world.armyUnits.filter((unit) => unit.zone === 'active' && unit.cell !== null);
  const need = sectors.filter((sector) => sector.mode === 'defend')
    .reduce((sum, sector) => sum + Math.max(0, sector.threat * defenseFactor - sumStrengthNear(world, active, sector.center, THREAT_RADIUS_KM)), 0);
  const free = resolveFreeBlocks(world).filter((block) => block.kind === 'ground').reduce((sum, block) => sum + block.strength, 0);
  return need > free;
}

export { hasSectorDeficit, planMoveFight };
