import { all } from '../config/database.js';
import { normalizeBattleRow } from '../models/battleModel.js';
import { normalizeWarRow } from '../models/warModel.js';
import { normalizeFrontForSideA, resolveBattleCooldown, resolveWarLeader } from '../combat/warLifecyclePolicy.js';
import {
  listSimulationBattleCounts,
  listSimulationWarLossTotals
} from './simulationWarStatisticsRepository.js';
import { findSimulationTimeline, listSimulationStateRows } from './simulationWarSharedRepository.js';

async function listSimulationBattleRows(simulationId) {
  return all(
    `
      SELECT *
      FROM simulation_battles
      WHERE simulation_id = ?
      ORDER BY war_id ASC, id DESC;
    `,
    [simulationId]
  );
}

async function listWarPointsDestroyedBySide(simulationId) {
  const rows = await all(
    `
      SELECT b.war_id, c.war_side, SUM(c.points_lost) AS points_lost
      FROM simulation_battle_casualties c
      INNER JOIN simulation_battles b ON b.id = c.battle_id
      WHERE c.simulation_id = ?
      GROUP BY b.war_id, c.war_side;
    `,
    [simulationId]
  );
  const pointsByWarId = new Map();

  for (const row of rows) {
    const warId = Number(row.war_id);

    if (!pointsByWarId.has(warId)) {
      pointsByWarId.set(warId, { destroyedBySideA: 0, destroyedBySideB: 0 });
    }

    const entry = pointsByWarId.get(warId);
    const points = Number(row.points_lost ?? 0);

    if (row.war_side === 'A') {
      entry.destroyedBySideB += points;
    } else {
      entry.destroyedBySideA += points;
    }
  }

  return pointsByWarId;
}

function resolveNetTerritoryForSideA(battles) {
  return battles.reduce((total, battle) => {
    const contribution =
      battle.status === 'completed' ? battle.territoryTransfer : battle.frontPosition;

    return total + normalizeFrontForSideA(contribution, battle.attackerSide);
  }, 0);
}

function decorateWar(war, { battles, losses, battleCounts, destroyedPoints, currentTurnNumber }) {
  const warBattles = battles.filter((battle) => battle.warId === war.id);
  const netTerritoryForSideA = resolveNetTerritoryForSideA(warBattles);
  const leadingSide = resolveWarLeader({
    netTerritoryForSideA,
    pointsDestroyedBySideA: destroyedPoints.destroyedBySideA,
    pointsDestroyedBySideB: destroyedPoints.destroyedBySideB
  });

  return {
    ...war,
    activeBattleCount: battleCounts.activeBattles,
    completedBattleCount: battleCounts.completedBattles,
    battleCount: battleCounts.activeBattles + battleCounts.completedBattles,
    totalLostQuantity: losses.quantity,
    totalLostPoints: losses.points,
    netTerritoryForSideA,
    leadingSide,
    leadingSideName:
      leadingSide === 'A' ? war.sideAName : leadingSide === 'B' ? war.sideBName : 'Izjednačeno',
    cooldown: resolveBattleCooldown(war, currentTurnNumber)
  };
}

async function listSimulationWars(simulationId) {
  const simulation = await findSimulationTimeline(simulationId);

  if (!simulation) {
    return null;
  }

  const [stateRows, warRows, participantRows, battleRows, lossTotals, battleCounts, destroyedPoints] = await Promise.all([
    listSimulationStateRows(simulationId),
    all('SELECT * FROM simulation_wars WHERE simulation_id = ? ORDER BY start_turn_number DESC, id DESC;', [simulationId]),
    all(`SELECT p.*, s.color AS state_color FROM simulation_war_participants p
      LEFT JOIN simulation_states s ON s.id = p.state_id
      WHERE p.simulation_id = ? ORDER BY p.war_id ASC, p.side ASC, p.id ASC;`, [
      simulationId
    ]),
    listSimulationBattleRows(simulationId),
    listSimulationWarLossTotals(simulationId),
    listSimulationBattleCounts(simulationId),
    listWarPointsDestroyedBySide(simulationId)
  ]);

  const participantsByWarId = new Map();

  for (const participant of participantRows) {
    const warId = Number(participant.war_id);

    if (!participantsByWarId.has(warId)) {
      participantsByWarId.set(warId, []);
    }

    participantsByWarId.get(warId).push(participant);
  }

  const battles = battleRows.map(normalizeBattleRow);
  const wars = warRows
    .map((warRow) => normalizeWarRow(warRow, participantsByWarId.get(Number(warRow.id)) ?? [], simulation.turnNumber))
    .map((war) =>
      decorateWar(war, {
        battles,
        losses: lossTotals.get(war.id) ?? { quantity: 0, points: 0 },
        battleCounts: battleCounts.get(war.id) ?? { activeBattles: 0, completedBattles: 0, territoryMoved: 0 },
        destroyedPoints: destroyedPoints.get(war.id) ?? { destroyedBySideA: 0, destroyedBySideB: 0 },
        currentTurnNumber: simulation.turnNumber
      })
    );

  const activeWars = wars.filter((war) => war.status === 'active');
  const activeParticipantIds = new Set(
    activeWars.flatMap((war) =>
      war.participants
        .filter((participant) => participant.status === 'active')
        .map((participant) => participant.stateId ?? `snapshot-${participant.id}`)
    )
  );

  return {
    simulation,
    participantOptions: stateRows.map((state) => ({
      id: Number(state.id),
      name: state.name,
      territories: Number(state.territories),
      participantType: Number(state.is_confederation) === 1 ? 'confederation' : 'state'
    })),
    metrics: {
      totalWars: wars.length,
      activeWars: activeWars.length,
      completedWars: wars.length - activeWars.length,
      activeParticipants: activeParticipantIds.size,
      activeBattles: wars.reduce((total, war) => total + war.activeBattleCount, 0),
      totalLostQuantity: wars.reduce((total, war) => total + war.totalLostQuantity, 0),
      totalTerritoryMoved: [...battleCounts.values()].reduce((total, entry) => total + entry.territoryMoved, 0)
    },
    wars
  };
}

export { listSimulationWars };
