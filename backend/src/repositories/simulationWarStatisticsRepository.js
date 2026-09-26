import { all } from '../config/database.js';
import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { combatCategories } from '../combat/combatCategories.js';

function createEmptyCategoryLosses() {
  const losses = {};

  for (const category of combatCategories) {
    losses[category] = { category, label: armyCategoryLabelByValue[category] ?? category, quantity: 0, points: 0 };
  }

  return losses;
}

function createEmptySideLosses() {
  return { quantity: 0, points: 0, byCategory: createEmptyCategoryLosses() };
}

function addLoss(target, row) {
  const quantity = Number(row.lost_quantity);
  const points = Number(row.points_lost);

  target.quantity += quantity;
  target.points += points;

  const bucket = target.byCategory[row.category];

  if (bucket) {
    bucket.quantity += quantity;
    bucket.points += points;
  }
}

async function listWarCasualtyRows(warId) {
  return all(
    `
      SELECT
        c.battle_id,
        c.war_side,
        c.participant_id,
        c.state_id,
        c.state_name_snapshot,
        c.category,
        c.lost_quantity,
        c.points_lost,
        c.is_un_contingent
      FROM simulation_battle_casualties c
      INNER JOIN simulation_battles b ON b.id = c.battle_id
      WHERE b.war_id = ?;
    `,
    [warId]
  );
}

function summarizeWarCasualties(casualtyRows) {
  const bySide = { A: createEmptySideLosses(), B: createEmptySideLosses() };
  const byUnContingent = { A: createEmptySideLosses(), B: createEmptySideLosses() };
  const byParticipantId = new Map();
  const byBattleId = new Map();

  for (const row of casualtyRows) {
    addLoss(bySide[row.war_side], row);

    // UN gubici ulaze u zbir strane koju UN podrzava, ali se ne pripisuju politickom ucesniku.
    if (Number(row.is_un_contingent ?? 0) === 1) {
      addLoss(byUnContingent[row.war_side], row);
    } else {
      const participantId = Number(row.participant_id);

      if (!byParticipantId.has(participantId)) {
        byParticipantId.set(participantId, { participantId, stateName: row.state_name_snapshot, ...createEmptySideLosses() });
      }

      addLoss(byParticipantId.get(participantId), row);
    }

    const battleId = Number(row.battle_id);

    if (!byBattleId.has(battleId)) {
      byBattleId.set(battleId, { battleId, A: createEmptySideLosses(), B: createEmptySideLosses() });
    }

    addLoss(byBattleId.get(battleId)[row.war_side], row);
  }

  return {
    bySide,
    byUnContingent,
    byParticipant: [...byParticipantId.values()],
    byBattle: byBattleId
  };
}

async function listSimulationWarLossTotals(simulationId) {
  const rows = await all(
    `
      SELECT
        b.war_id,
        SUM(c.lost_quantity) AS lost_quantity,
        SUM(c.points_lost) AS points_lost
      FROM simulation_battle_casualties c
      INNER JOIN simulation_battles b ON b.id = c.battle_id
      WHERE c.simulation_id = ?
      GROUP BY b.war_id;
    `,
    [simulationId]
  );

  return new Map(
    rows.map((row) => [
      Number(row.war_id),
      { quantity: Number(row.lost_quantity ?? 0), points: Number(row.points_lost ?? 0) }
    ])
  );
}

async function listSimulationBattleCounts(simulationId) {
  const rows = await all(
    `
      SELECT war_id, status, COUNT(*) AS battle_count, COALESCE(SUM(ABS(territory_transfer)), 0) AS territory_moved
      FROM simulation_battles
      WHERE simulation_id = ?
      GROUP BY war_id, status;
    `,
    [simulationId]
  );
  const countsByWarId = new Map();

  for (const row of rows) {
    const warId = Number(row.war_id);

    if (!countsByWarId.has(warId)) {
      countsByWarId.set(warId, { activeBattles: 0, completedBattles: 0, territoryMoved: 0 });
    }

    const entry = countsByWarId.get(warId);
    entry[row.status === 'active' ? 'activeBattles' : 'completedBattles'] = Number(row.battle_count);
    entry.territoryMoved += Number(row.territory_moved ?? 0);
  }

  return countsByWarId;
}

export {
  createEmptySideLosses,
  listSimulationBattleCounts,
  listSimulationWarLossTotals,
  listWarCasualtyRows,
  summarizeWarCasualties
};
