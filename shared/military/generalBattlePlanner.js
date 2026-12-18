import { distanceKm, findRetreatCell } from './generalGeometry.js';
import { isOrderFree } from './generalBlocks.js';

// Bitke u toku (REQ-SW-394): pojacanja, avijacija iz dometa baze i dobrovoljno povlacenje pred porazom.
// battle: { id, cell, name, ourStrength, enemyStrength, ourReference, breakRatio, armyUnitIds }.
const BREAK_MARGIN = 0.1;
const HOPELESS_RATIO = 0.5;

function ratioOf(our, enemy) {
  return enemy > 0 ? our / enemy : Infinity;
}

function takeNearest(world, pool, cell, maxKm, kind) {
  let bestIndex = -1;
  let bestKm = Infinity;
  pool.forEach((block, index) => {
    if (block.kind !== kind) return;
    const km = distanceKm(world, block.cell, cell);
    if (km <= maxKm && km < bestKm) {
      bestIndex = index;
      bestKm = km;
    }
  });
  return bestIndex < 0 ? null : { block: pool.splice(bestIndex, 1)[0], km: bestKm };
}

function joinAction(block, battle, km, label) {
  return {
    groupId: block.id, unitIds: block.unitIds, payload: { type: 'join_battle', targetBattleId: battle.id },
    reason: `${label} u bitku ${battle.name ?? `#${battle.id}`} (${Math.round(km)} km, snaga ${Math.round(block.strength)})`
  };
}

function retreatActions(world, battle) {
  const actions = [];
  battle.armyUnitIds.forEach((unitId) => {
    const unit = world.armyUnits.find((entry) => entry.id === unitId);
    if (!unit || unit.cell === null || !isOrderFree(unit.order)) return;
    const targetCell = findRetreatCell(world, unit.cell, battle.cell, world.rules.retreatKm);
    if (targetCell === null) return;
    actions.push({
      groupId: unit.id, unitIds: [unit.id], payload: { type: 'retreat', targetCell },
      reason: `Povlacenje iz bitke ${battle.name ?? `#${battle.id}`}: snaga pala blizu praga poraza, pojacanje ne stize`
    });
  });
  return actions;
}

function reachableGround(world, pool, battle, maxKm) {
  return pool
    .filter((block) => block.kind === 'ground' && distanceKm(world, block.cell, battle.cell) <= maxKm)
    .reduce((sum, block) => sum + block.strength, 0);
}

function planBattles(world, pool, params) {
  const actions = [];
  const notes = [];
  for (const battle of world.battles) {
    let our = battle.ourStrength;
    let reinforced = false;
    // Bez nade da stignemo bar 0.5 odnosa: ne hraniti bitku; povuci ako smije (REQ-SW-548).
    // Ustanici izbjegavaju velike bitke: hopelessRatio 1 (REQ-SW-882).
    const reachable = reachableGround(world, pool, battle, params.reinforceKm);
    if (ratioOf(our + reachable, battle.enemyStrength) < (params.hopelessRatio ?? HOPELESS_RATIO)) {
      notes.push(`Bitka ${battle.name ?? `#${battle.id}`}: beznadezna (dostupno ${Math.round(our + reachable)} vs ${Math.round(battle.enemyStrength)})`);
      if (params.allowRetreat) {
        const retreats = retreatActions(world, battle);
        actions.push(...retreats);
        if (!retreats.length) notes.push(`Bitka ${battle.name ?? `#${battle.id}`}: povlacenje nije moguce (rucna naredjenja).`);
      }
      continue;
    }
    while (ratioOf(our, battle.enemyStrength) < params.reinforceRatio) {
      const found = takeNearest(world, pool, battle.cell, params.reinforceKm, 'ground');
      if (!found) break;
      actions.push(joinAction(found.block, battle, found.km, 'Pojacanje'));
      our += found.block.strength;
      reinforced = true;
    }
    while (ratioOf(our, battle.enemyStrength) < params.airRatio) {
      const found = takeNearest(world, pool, battle.cell, world.rules.airBaseRadiusKm, 'air');
      if (!found) break;
      actions.push(joinAction(found.block, battle, found.km, 'Avijacija'));
      our += found.block.strength;
      reinforced = true;
    }
    const nearBreak = battle.ourReference > 0 && battle.ourStrength / battle.ourReference <= battle.breakRatio + BREAK_MARGIN;
    if (nearBreak && !reinforced && params.allowRetreat) {
      const retreats = retreatActions(world, battle);
      actions.push(...retreats);
      if (!retreats.length) notes.push(`Bitka ${battle.name ?? `#${battle.id}`}: blizu poraza, a jedinice imaju rucna naredjenja.`);
    }
  }
  return { actions, notes };
}

export { planBattles };
