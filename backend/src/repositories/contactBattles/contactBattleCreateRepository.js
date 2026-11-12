import { all, run } from '../../config/database.js';
import { createHexGrid } from '../../../../shared/map/index.js';
import { buildContactBattleName, cellDistanceKm, resolveStacksStrength } from '../../../../shared/movement/index.js';
import { insertEngagements, listStackRowsForGroups } from '../simulationBattleEngagementQueries.js';
import { listWarParticipantRows } from '../simulationWarSharedRepository.js';

// Nastanak bitke susreta i pridruzivanje (REQ-SW-353): ucesnici su jedinice sa mape, referentna snaga
// strane je zbir borbenih poena pri ulasku, uz snagu svakog pojacanja (REQ-SW-354).
async function listGroupContext(groupIds) {
  if (!groupIds.length) return new Map();
  const rows = await all(
    `SELECT g.id, g.name, g.army_id, a.name AS army_name, a.state_id FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id WHERE g.id IN (${groupIds.map(() => '?').join(', ')});`,
    groupIds
  );
  return new Map(rows.map((row) => [Number(row.id), row]));
}

// Ucesnik rata za drzavu vojske: sama drzava ili konfederacija ciji je clan.
function resolveParticipant(participants, stateId, membersOf) {
  const active = participants.filter((row) => row.status === 'active');
  return active.find((row) => Number(row.state_id) === Number(stateId))
    ?? active.find((row) => (membersOf.get(Number(row.state_id)) ?? []).includes(Number(stateId)))
    ?? null;
}

async function buildSideEngagements(simulationId, participants, groupIds, membersOf) {
  const groups = await listGroupContext(groupIds);
  const stacks = await listStackRowsForGroups(simulationId, groupIds);
  const engagements = [];
  for (const groupId of groupIds) {
    const group = groups.get(Number(groupId));
    const ownStacks = stacks.filter((stack) => Number(stack.group_id) === Number(groupId));
    const participant = group ? resolveParticipant(participants, group.state_id, membersOf) : null;
    if (!participant || !ownStacks.length) continue;
    engagements.push({
      participantId: Number(participant.id),
      stateId: Number(participant.state_id),
      stateName: participant.state_name_snapshot,
      isUnContingent: false,
      armyId: Number(group.army_id),
      armyName: group.army_name,
      groupId: Number(groupId),
      groupName: group.name,
      stacks: ownStacks
    });
  }
  return { engagements, strength: resolveStacksStrength(engagements.flatMap((entry) => entry.stacks)) };
}

async function resolveBattleName(simulationId, mapContext, centerCell, cities) {
  const grid = mapContext.grid ?? createHexGrid(mapContext.map.cols, mapContext.map.rows);
  const nearest = [...cities].sort((left, right) => (
    cellDistanceKm(grid, Number(left.map_cell), centerCell) - cellDistanceKm(grid, Number(right.map_cell), centerCell)
  ))[0];
  const rows = await all('SELECT name FROM simulation_battles WHERE simulation_id = ?;', [simulationId]);
  return buildContactBattleName(nearest?.name ?? null, rows.map((row) => row.name));
}

async function insertContactBattleRow(simulationId, simulation, { warId, attackerSide, name, centerCell, leaders, strengths }) {
  const result = await run(
    `INSERT INTO simulation_battles (
       simulation_id, war_id, name, status, attacker_participant_id, defender_participant_id, attacker_side,
       attacker_state_id, defender_state_id, attacker_state_name, defender_state_name, attacker_territorial_state_name,
       defender_territorial_state_name, target_territory, backline_territory, front_position, created_turn_number,
       created_year, created_month, origin, map_center_cell, map_target_cells, map_backline_cells,
       ref_attacker_points, ref_defender_points)
     VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 0, ?, ?, ?, 'contact', ?, ?, '[]', ?, ?);`,
    [
      simulationId, warId, name, Number(leaders.attacker.id), Number(leaders.defender.id), attackerSide,
      Number(leaders.attacker.state_id), Number(leaders.defender.state_id), leaders.attacker.state_name_snapshot,
      leaders.defender.state_name_snapshot, leaders.attacker.state_name_snapshot, leaders.defender.state_name_snapshot,
      simulation.turnNumber, simulation.currentYear, simulation.currentMonth, centerCell, JSON.stringify([centerCell]),
      strengths.attacker, strengths.defender
    ]
  );
  return Number(result.lastID);
}

// battle: { warId, centerCell, attackerSide, units: [{ unitId, role }] }; vraca id bitke ili null.
async function createContactBattle({ simulationId, simulation, battle, mapContext, cities, membersOf }) {
  const participants = await listWarParticipantRows(battle.warId);
  const idsOf = (role) => battle.units.filter((entry) => entry.role === role).map((entry) => entry.unitId);
  const attacker = await buildSideEngagements(simulationId, participants, idsOf('attacker'), membersOf);
  const defender = await buildSideEngagements(simulationId, participants, idsOf('defender'), membersOf);
  if (!attacker.engagements.length || !defender.engagements.length) return null;
  const leaderOf = (side) => participants.find((row) => Number(row.id) === side.engagements[0].participantId);
  const battleId = await insertContactBattleRow(simulationId, simulation, {
    warId: battle.warId,
    attackerSide: battle.attackerSide,
    name: await resolveBattleName(simulationId, mapContext, battle.centerCell, cities),
    centerCell: battle.centerCell,
    leaders: { attacker: leaderOf(attacker), defender: leaderOf(defender) },
    strengths: { attacker: attacker.strength, defender: defender.strength }
  });
  await insertEngagements(simulationId, battleId, 'attacker', attacker.engagements, simulation.turnNumber);
  await insertEngagements(simulationId, battleId, 'defender', defender.engagements, simulation.turnNumber);
  await run('UPDATE simulation_wars SET last_battle_turn_number = ?, version = version + 1 WHERE id = ?;', [simulation.turnNumber, battle.warId]);
  return battleId;
}

// Pojacanje: jedinice ulaze na stranu role, a referentna snaga strane raste za njihovu snagu.
async function joinContactBattle({ simulationId, simulation, battleId, role, groupIds, membersOf }) {
  const [battleRow] = await all("SELECT id, war_id FROM simulation_battles WHERE id = ? AND status = 'active';", [battleId]);
  if (!battleRow) return 0;
  const [locked] = await all(
    `SELECT COUNT(*) AS count FROM simulation_battle_engagements WHERE status = 'active' AND group_id IN (${groupIds.map(() => '?').join(', ')});`,
    groupIds
  );
  if (Number(locked?.count) > 0) return 0;
  const participants = await listWarParticipantRows(Number(battleRow.war_id));
  const side = await buildSideEngagements(simulationId, participants, groupIds, membersOf);
  if (!side.engagements.length) return 0;
  await insertEngagements(simulationId, battleId, role, side.engagements, simulation.turnNumber);
  const column = role === 'attacker' ? 'ref_attacker_points' : 'ref_defender_points';
  await run(`UPDATE simulation_battles SET ${column} = ${column} + ?, version = version + 1 WHERE id = ?;`, [side.strength, battleId]);
  return side.engagements.length;
}

export { buildSideEngagements, createContactBattle, joinContactBattle, resolveParticipant };
