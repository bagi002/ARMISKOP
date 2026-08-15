import { all } from '../config/database.js';
import { normalizeBattleRow } from '../models/battleModel.js';
import { normalizePeaceAgreementRow, normalizeWarRow } from '../models/warModel.js';
import { normalizeFrontForSideA, resolveBattleCooldown, resolveWarLeader } from '../combat/warLifecyclePolicy.js';
import { listWarSideForces } from './simulationWarForcesReadRepository.js';
import { buildWarTimeline } from './simulationWarTimelineReadRepository.js';
import {
  createEmptySideLosses,
  listWarCasualtyRows,
  summarizeWarCasualties
} from './simulationWarStatisticsRepository.js';
import { resolveConfederationMembersById } from './simulationConfederationWarRepository.js';
import {
  findSimulationTimeline,
  findWarRow,
  listBattleRows,
  listSimulationStateRows,
  listWarParticipantRows,
  resolveTerritoryReservationsByState
} from './simulationWarSharedRepository.js';

async function listPeaceAgreements(warId) {
  const agreementRows = await all(
    'SELECT * FROM simulation_war_peace_agreements WHERE war_id = ? ORDER BY signed_turn_number DESC, id DESC;',
    [warId]
  );

  if (agreementRows.length === 0) {
    return [];
  }

  const partyRows = await all(
    `
      SELECT p.*
      FROM simulation_war_peace_parties p
      INNER JOIN simulation_war_peace_agreements a ON a.id = p.agreement_id
      WHERE a.war_id = ?
      ORDER BY p.id ASC;
    `,
    [warId]
  );
  const partiesByAgreementId = new Map();

  for (const partyRow of partyRows) {
    const agreementId = Number(partyRow.agreement_id);

    if (!partiesByAgreementId.has(agreementId)) {
      partiesByAgreementId.set(agreementId, []);
    }

    partiesByAgreementId.get(agreementId).push(partyRow);
  }

  return agreementRows.map((agreementRow) =>
    normalizePeaceAgreementRow(agreementRow, partiesByAgreementId.get(Number(agreementRow.id)) ?? [])
  );
}

function decorateBattlesWithLosses(battles, lossesByBattleId) {
  return battles.map((battle) => {
    const losses = lossesByBattleId.get(battle.id) ?? { A: createEmptySideLosses(), B: createEmptySideLosses() };
    const attackerLosses = battle.attackerSide === 'A' ? losses.A : losses.B;
    const defenderLosses = battle.attackerSide === 'A' ? losses.B : losses.A;

    return {
      ...battle,
      attackerLostQuantity: attackerLosses.quantity,
      attackerLostPoints: attackerLosses.points,
      defenderLostQuantity: defenderLosses.quantity,
      defenderLostPoints: defenderLosses.points
    };
  });
}

function buildSideSummary({ war, sideKey, casualtyStats, forces }) {
  const participants = war.participants.filter((participant) => participant.side === sideKey);
  const lossesByParticipantId = new Map(casualtyStats.byParticipant.map((entry) => [entry.participantId, entry]));

  return {
    key: sideKey,
    name: sideKey === 'A' ? war.sideAName : war.sideBName,
    participants: participants.map((participant) => ({
      ...participant,
      losses: lossesByParticipantId.get(participant.id) ?? createEmptySideLosses(),
      armyCount: forces.find((force) => force.participantId === participant.id)?.armies.length ?? 0
    })),
    activeParticipantCount: participants.filter((participant) => participant.status === 'active').length,
    losses: casualtyStats.bySide[sideKey]
  };
}

async function findSimulationWarDetail(simulationId, warId) {
  const simulation = await findSimulationTimeline(simulationId);

  if (!simulation) {
    return null;
  }

  const warRow = await findWarRow(simulationId, warId);

  if (!warRow) {
    return null;
  }

  const [participantRows, battleRows, casualtyRows, peaceAgreements, stateRows, reservations, confederationMembers] =
    await Promise.all([
      listWarParticipantRows(warId),
      listBattleRows(warId),
      listWarCasualtyRows(warId),
      listPeaceAgreements(warId),
      listSimulationStateRows(simulationId),
      resolveTerritoryReservationsByState(simulationId),
      resolveConfederationMembersById(simulationId)
    ]);

  const war = normalizeWarRow(warRow, participantRows, simulation.turnNumber);
  const casualtyStats = summarizeWarCasualties(casualtyRows);
  const battles = decorateBattlesWithLosses(battleRows.map(normalizeBattleRow), casualtyStats.byBattle);
  const activeParticipants = war.participants.filter((participant) => participant.status === 'active');
  const forces = war.status === 'active' ? await listWarSideForces(simulationId, activeParticipants) : [];

  const netTerritoryForSideA = battles.reduce(
    (total, battle) =>
      total +
      normalizeFrontForSideA(battle.status === 'completed' ? battle.territoryTransfer : battle.frontPosition, battle.attackerSide),
    0
  );
  const leadingSide = resolveWarLeader({
    netTerritoryForSideA,
    pointsDestroyedBySideA: casualtyStats.bySide.B.points,
    pointsDestroyedBySideB: casualtyStats.bySide.A.points
  });

  const activeParticipantStateIds = new Set(activeParticipants.map((participant) => participant.stateId));

  return {
    simulation,
    war: {
      ...war,
      leadingSide,
      leadingSideName: leadingSide === 'A' ? war.sideAName : leadingSide === 'B' ? war.sideBName : 'Izjednaceno',
      netTerritoryForSideA,
      cooldown: resolveBattleCooldown(war, simulation.turnNumber),
      activeBattleCount: battles.filter((battle) => battle.status === 'active').length,
      completedBattleCount: battles.filter((battle) => battle.status === 'completed').length
    },
    sides: {
      A: buildSideSummary({ war, sideKey: 'A', casualtyStats, forces }),
      B: buildSideSummary({ war, sideKey: 'B', casualtyStats, forces })
    },
    battles,
    activeBattles: battles.filter((battle) => battle.status === 'active'),
    completedBattles: battles.filter((battle) => battle.status === 'completed'),
    peaceAgreements,
    timeline: buildWarTimeline(war, battles, peaceAgreements),
    forces,
    availableParticipantOptions: stateRows
      .filter((stateRow) => !activeParticipantStateIds.has(Number(stateRow.id)))
      .map((stateRow) => ({
        id: Number(stateRow.id),
        name: stateRow.name,
        participantType: Number(stateRow.is_confederation) === 1 ? 'confederation' : 'state'
      })),
    confederationMembers: Object.fromEntries(confederationMembers),
    territoryAvailability: stateRows.map((stateRow) => ({
      stateId: Number(stateRow.id),
      name: stateRow.name,
      territories: Number(stateRow.territories),
      reserved: reservations.get(Number(stateRow.id)) ?? 0,
      available: Math.max(0, Number(stateRow.territories) - (reservations.get(Number(stateRow.id)) ?? 0))
    }))
  };
}

export { findSimulationWarDetail };
