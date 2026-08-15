import { all } from '../config/database.js';
import { normalizeBattleRow, normalizeCasualtyRow, normalizeEngagementRow, normalizeRoundRow } from '../models/battleModel.js';
import { normalizeWarRow } from '../models/warModel.js';
import { buildSideForces } from './simulationBattleSideForcesModel.js';
import {
  findBattleRow,
  findSimulationTimeline,
  findWarRow,
  listBattleEngagementRows,
  listEngagedStacks,
  listWarParticipantRows
} from './simulationWarSharedRepository.js';

async function listBattleRoundRows(battleId) {
  return all('SELECT * FROM simulation_battle_rounds WHERE battle_id = ? ORDER BY round_number ASC;', [battleId]);
}

async function listBattleCasualtyRows(battleId) {
  return all('SELECT * FROM simulation_battle_casualties WHERE battle_id = ? ORDER BY id ASC;', [battleId]);
}

async function listEngagementStackSnapshots(battleId) {
  return all(
    `
      SELECT engagement_id, stack_id, name, category, attack, defense, health, initial_quantity
      FROM simulation_battle_engagement_stacks
      WHERE battle_id = ?
      ORDER BY id ASC;
    `,
    [battleId]
  );
}

function indexSnapshotsByEngagementId(snapshotRows) {
  const snapshotsByEngagementId = new Map();

  for (const snapshotRow of snapshotRows) {
    const engagementId = Number(snapshotRow.engagement_id);

    if (!snapshotsByEngagementId.has(engagementId)) {
      snapshotsByEngagementId.set(engagementId, []);
    }

    snapshotsByEngagementId.get(engagementId).push(snapshotRow);
  }

  return snapshotsByEngagementId;
}

async function findSimulationBattleDetail(simulationId, warId, battleId) {
  const simulation = await findSimulationTimeline(simulationId);

  if (!simulation) {
    return null;
  }

  const [warRow, battleRow] = await Promise.all([findWarRow(simulationId, warId), findBattleRow(simulationId, battleId)]);

  if (!warRow || !battleRow || Number(battleRow.war_id) !== Number(warId)) {
    return null;
  }

  const [participantRows, engagementRows, liveStacks, roundRows, casualtyRows, snapshotRows] = await Promise.all([
    listWarParticipantRows(warId),
    listBattleEngagementRows(battleId),
    listEngagedStacks(battleId),
    listBattleRoundRows(battleId),
    listBattleCasualtyRows(battleId),
    listEngagementStackSnapshots(battleId)
  ]);

  const snapshotsByEngagementId = indexSnapshotsByEngagementId(snapshotRows);
  const engagements = engagementRows.map(normalizeEngagementRow);
  const casualties = casualtyRows.map(normalizeCasualtyRow);
  const attackerStacks = liveStacks.filter((stack) => stack.side === 'attacker');
  const defenderStacks = liveStacks.filter((stack) => stack.side === 'defender');
  const sideContext = { engagements, liveStacks, snapshotsByEngagementId, casualties };

  return {
    simulation,
    war: normalizeWarRow(warRow, participantRows, simulation.turnNumber),
    battle: normalizeBattleRow(battleRow),
    attacker: buildSideForces({ ...sideContext, sideKey: 'attacker', opponentStacks: defenderStacks }),
    defender: buildSideForces({ ...sideContext, sideKey: 'defender', opponentStacks: attackerStacks }),
    rounds: roundRows.map(normalizeRoundRow),
    casualties
  };
}

export { findSimulationBattleDetail };
