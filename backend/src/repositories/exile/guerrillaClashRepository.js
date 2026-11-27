import { all, run } from '../../config/database.js';
import {
  GUERRILLA_RELATION_PENALTY, listGuerrillaClashes, resolveAllowedHolders, resolveGuerrillaClash, resolveRetreatPlan,
  resolveStacksStrength
} from '../../../../shared/movement/index.js';
import { applyLossRatio } from '../contactBattles/contactRetreatRepository.js';
import { adjustRelation } from '../diplomacy/relationRepository.js';

// Okrsaj gerile i vojske drzave jurisdikcije na istoj celiji, bez rata (REQ-SW-699).

function inList(ids) {
  return ids.map(() => '?').join(', ');
}

async function loadSideStrength(groupIds) {
  const stacks = await all(
    `SELECT attack, defense, health, quantity FROM simulation_army_weapon_stacks
     WHERE group_id IN (${inList(groupIds)}) AND quantity > 0 AND transit_kind IS NULL;`,
    groupIds
  );
  return resolveStacksStrength(stacks);
}

async function loadGroups(groupIds) {
  return all(`SELECT id, army_id, personnel, map_cell FROM simulation_army_groups WHERE id IN (${inList(groupIds)});`, groupIds);
}

async function applySideLosses(simulationId, groupIds, ratio) {
  if (ratio <= 0) return;
  for (const group of await loadGroups(groupIds)) await applyLossRatio(simulationId, group, ratio);
}

// Gerila koja izgubi se povlaci po celijama na kojima smije biti; bez puta je unistena.
async function retreatGuerrilla(simulationId, clash, context) {
  const friendlyStates = resolveAllowedHolders(context.relations, clash.exileStateId);
  for (const group of await loadGroups(clash.guerrillaIds)) {
    const plan = resolveRetreatPlan({
      grid: context.grid, holderByCell: context.holderByCell, friendlyStates, startCell: Number(group.map_cell),
      centerCell: clash.cell, minKm: context.rules.retreatKm
    });
    if (!plan) {
      await applyLossRatio(simulationId, group, 1);
      await run('UPDATE simulation_army_groups SET map_order = NULL, move_progress = 0 WHERE id = ?;', [group.id]);
      continue;
    }
    if (plan.breakout) await applyLossRatio(simulationId, group, context.rules.breakoutLossRatio);
    const order = {
      type: 'retreat', target: { cell: plan.cell }, unitTarget: plan.cell, path: plan.path, formationId: null,
      issuedTurn: context.turnNumber, patrolIndex: 0, forced: true, friendlyOnly: !plan.breakout, breakout: plan.breakout, battleId: null
    };
    await run('UPDATE simulation_army_groups SET map_order = ?, move_progress = 0 WHERE id = ?;', [JSON.stringify(order), group.id]);
  }
}

async function insertClash(simulationId, turnNumber, clash, strengths, outcome) {
  await run(
    `INSERT INTO simulation_guerrilla_clashes (simulation_id, turn_number, map_cell, exile_state_id, host_state_id, guerrilla_strength,
       host_strength, guerrilla_loss_ratio, host_loss_ratio, winner, guerrilla_group_ids, host_group_ids)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, turnNumber, clash.cell, clash.exileStateId, clash.hostStateId, strengths.guerrilla, strengths.host,
      outcome.guerrillaLossRatio, outcome.hostLossRatio, outcome.winner, JSON.stringify(clash.guerrillaIds), JSON.stringify(clash.hostIds)]
  );
}

// units: jedinice koraka kretanja (sa guerrilla, engaged, retreating). context: { relations, grid, holderByCell, rules, turnNumber }.
async function applyGuerrillaClashes(simulationId, units, context) {
  const hosts = context.relations.guerrillaHosts ?? {};
  const jurisdictionOf = new Map(Object.entries(hosts).map(([exileId, list]) => [Number(exileId), Number(list[0])]));
  if (!jurisdictionOf.size) return 0;
  const isAtWar = (left, right) => (context.relations.enemies?.[String(left)] ?? []).map(Number).includes(Number(right));
  const clashes = listGuerrillaClashes({ units, jurisdictionOf, isAtWar });
  for (const clash of clashes) {
    const strengths = { guerrilla: await loadSideStrength(clash.guerrillaIds), host: await loadSideStrength(clash.hostIds) };
    const outcome = resolveGuerrillaClash({ hostStrength: strengths.host, guerrillaStrength: strengths.guerrilla });
    await applySideLosses(simulationId, clash.guerrillaIds, outcome.guerrillaLossRatio);
    await applySideLosses(simulationId, clash.hostIds, outcome.hostLossRatio);
    if (outcome.winner === 'host') await retreatGuerrilla(simulationId, clash, context);
    await adjustRelation(simulationId, clash.exileStateId, clash.hostStateId, GUERRILLA_RELATION_PENALTY, context.turnNumber);
    await insertClash(simulationId, context.turnNumber, clash, strengths, outcome);
  }
  return clashes.length;
}

async function listGuerrillaClashRows(simulationId, stateId, limit = 10) {
  const rows = await all(
    `SELECT c.*, h.name AS host_name FROM simulation_guerrilla_clashes c
     LEFT JOIN simulation_states h ON h.id = c.host_state_id
     WHERE c.simulation_id = ? AND c.exile_state_id = ? ORDER BY c.id DESC LIMIT ?;`,
    [simulationId, stateId, limit]
  );
  return rows.map((row) => ({
    id: Number(row.id), turnNumber: Number(row.turn_number), cell: Number(row.map_cell),
    hostStateId: Number(row.host_state_id), hostName: row.host_name,
    guerrillaStrength: Number(row.guerrilla_strength), hostStrength: Number(row.host_strength),
    guerrillaLossPercent: Number(row.guerrilla_loss_ratio) * 100, hostLossPercent: Number(row.host_loss_ratio) * 100,
    winner: row.winner
  }));
}

export { applyGuerrillaClashes, listGuerrillaClashRows };
