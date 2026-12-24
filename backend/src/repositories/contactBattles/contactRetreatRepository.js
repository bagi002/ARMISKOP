import { all, run } from '../../config/database.js';
import { isBaseBound, resolveOwnStates, resolveRetreatPlan } from '../../../../shared/movement/index.js';
import { conflictError } from '../../services/warErrors.js';
import { sendGroupExcessToReserve } from '../simulationArmyExcessRepository.js';
import { findSimulationTurnNumber } from '../simulationArmyReserveRepository.js';
import { loadMovementRelations } from '../movement/movementRelationsRepository.js';
import { loadMovementMap } from '../movement/unitPositionRepository.js';
import { loadBattleRules } from './battleRulesRepository.js';

// Povlacenje iz bitke susreta (REQ-SW-356). Prinudno povlacenje se ne moze otkazati ni promijeniti;
// opkoljena jedinica se probija uz gubitak dijela ljudi i naoruzanja, a bez svoje teritorije gubi sve.
function retreatError(message) {
  return conflictError(message, 'unit_encircled');
}

async function applyLossRatio(simulationId, group, ratio) {
  const keep = Math.max(0, 1 - ratio);
  const stacks = await all('SELECT id, quantity FROM simulation_army_weapon_stacks WHERE group_id = ?;', [group.id]);
  for (const stack of stacks) {
    const remaining = Math.floor(Number(stack.quantity) * keep);
    if (remaining > 0) await run('UPDATE simulation_army_weapon_stacks SET quantity = ? WHERE id = ?;', [remaining, stack.id]);
    else await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [stack.id]);
  }
  await run('UPDATE simulation_army_groups SET personnel = ? WHERE id = ?;', [Math.floor(Number(group.personnel) * keep), group.id]);
  if (keep > 0) await sendGroupExcessToReserve(simulationId, Number(group.army_id), Number(group.id));
}

function friendlyStatesOf(relations, stateId) {
  const friendly = resolveOwnStates(relations, stateId);
  (relations.allies?.[String(stateId)] ?? []).forEach((ally) => friendly.add(Number(ally)));
  return friendly;
}

// groupIds: jedinice koje se povlace od centra bitke centerCell. forced: prinudno (poraz);
// dobrovoljno povlacenje opkoljene jedinice se odbija. Vraca [{ groupId, outcome }].
async function assignBattleRetreats(simulationId, { groupIds, centerCell, battleId, forced }) {
  if (!groupIds.length || centerCell === null || centerCell === undefined) return [];
  const [movement, context, rules, issuedTurn] = await Promise.all([
    loadMovementRelations(simulationId), loadMovementMap(simulationId), loadBattleRules(simulationId), findSimulationTurnNumber(simulationId)
  ]);
  if (!context) return [];
  // Avijacija uvijek ostaje u bazi i ne povlaci se kopnom (REQ-SW-454).
  const groups = (await all(
    `SELECT g.id, g.army_id, g.personnel, g.map_cell, g.unit_type, a.state_id FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id WHERE g.id IN (${groupIds.map(() => '?').join(', ')}) AND g.map_cell IS NOT NULL;`,
    groupIds
  )).filter((group) => !isBaseBound(group.unit_type));
  const results = [];
  for (const group of groups) {
    const plan = resolveRetreatPlan({
      grid: context.grid,
      holderByCell: context.holderByCell,
      friendlyStates: friendlyStatesOf(movement.relations, group.state_id),
      startCell: Number(group.map_cell),
      centerCell: Number(centerCell),
      minKm: rules.retreatKm
    });
    if (!forced && (!plan || plan.breakout)) throw retreatError('Jedinica je opkoljena: povlačenje je moguće samo probojem poslije poraza.');
    if (!plan) {
      await applyLossRatio(simulationId, group, 1);
      await run('UPDATE simulation_army_groups SET map_order = NULL, move_progress = 0 WHERE id = ?;', [group.id]);
      results.push({ groupId: Number(group.id), outcome: 'destroyed' });
      continue;
    }
    if (plan.breakout) await applyLossRatio(simulationId, group, rules.breakoutLossRatio);
    const order = {
      type: 'retreat', target: { cell: plan.cell }, unitTarget: plan.cell, path: plan.path, formationId: null, issuedTurn,
      patrolIndex: 0, forced: Boolean(forced), friendlyOnly: !plan.breakout, breakout: plan.breakout, battleId: battleId ?? null
    };
    await run('UPDATE simulation_army_groups SET map_order = ?, move_progress = 0 WHERE id = ?;', [JSON.stringify(order), group.id]);
    results.push({ groupId: Number(group.id), outcome: plan.breakout ? 'breakout' : 'retreat' });
  }
  return results;
}

export { applyLossRatio, assignBattleRetreats };
