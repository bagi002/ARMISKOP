import { findCrisisByWarId } from './confederation/independenceCrisisRepository.js';
import { normalizeBattleRow } from '../models/battleModel.js';
import { normalizeWarRow } from '../models/warModel.js';
import { normalizeFrontForSideA, resolveBattleCooldown, resolveWarLeader } from '../combat/warLifecyclePolicy.js';
import { listWarSideForces } from './simulationWarForcesReadRepository.js';
import { buildWarTimeline } from './simulationWarTimelineReadRepository.js';
import {
  createEmptySideLosses,
  listWarCasualtyRows,
  summarizeWarCasualties
} from './simulationWarStatisticsRepository.js';
import { resolveHeldTerritory } from './simulationWarHeldTerritoryRepository.js';
import { resolveConfederationMembersById } from './simulationConfederationWarRepository.js';
import { findUnEntityState } from './simulationBattleUnContingentRepository.js';
import { findActiveUnWarMandate } from './simulationUnWarMandateRepository.js';
import { findActiveCeasefire, listPeaceAgreements } from './simulationWarPeaceReadRepository.js';
import {
  findSimulationTimeline,
  findWarRow,
  listBattleRows,
  listSimulationStateRows,
  listWarParticipantRows,
  resolveTerritoryReservationsByState
} from './simulationWarSharedRepository.js';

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

function buildSideSummary({ war, sideKey, casualtyStats, forces, unMandate }) {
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
    losses: casualtyStats.bySide[sideKey],
    unContingentLosses: casualtyStats.byUnContingent[sideKey],
    unMandate: unMandate?.side === sideKey ? unMandate : null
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

  const [participantRows, battleRows, casualtyRows, peaceAgreements, stateRows, reservations, confederationMembers, independenceCrisis] =
    await Promise.all([
      listWarParticipantRows(warId),
      listBattleRows(warId),
      listWarCasualtyRows(warId),
      listPeaceAgreements(warId),
      listSimulationStateRows(simulationId),
      resolveTerritoryReservationsByState(simulationId),
      resolveConfederationMembersById(simulationId),
      findCrisisByWarId(simulationId, warId)
    ]);

  const war = normalizeWarRow(warRow, participantRows, simulation.turnNumber);
  const casualtyStats = summarizeWarCasualties(casualtyRows);
  const battles = decorateBattlesWithLosses(battleRows.map(normalizeBattleRow), casualtyStats.byBattle);
  const activeParticipants = war.participants.filter((participant) => participant.status === 'active');
  const unMandate = war.status === 'active' ? await findActiveUnWarMandate(simulationId, warId) : null;
  const unEntity = unMandate ? await findUnEntityState(simulationId) : null;
  const forces =
    war.status === 'active'
      ? await listWarSideForces(
          simulationId,
          activeParticipants,
          unEntity ? { ...unEntity, mandateSide: unMandate.side, mandateMissionMode: unMandate.missionMode } : null
        )
      : [];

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

  const heldTerritory = war.status === 'active' ? await resolveHeldTerritory(simulationId, war.participants, confederationMembers) : null;
  const activeParticipantStateIds = new Set(activeParticipants.map((participant) => participant.stateId));
  const activeCeasefire = findActiveCeasefire(peaceAgreements, simulation.turnNumber);

  return {
    simulation,
    war: {
      ...war,
      ...(independenceCrisis ? { independenceCrisis } : {}),
      leadingSide,
      leadingSideName: leadingSide === 'A' ? war.sideAName : leadingSide === 'B' ? war.sideBName : 'Izjednačeno',
      netTerritoryForSideA,
      heldTerritory,
      cooldown: resolveBattleCooldown(war, simulation.turnNumber),
      activeCeasefire,
      activeBattleCount: battles.filter((battle) => battle.status === 'active').length,
      completedBattleCount: battles.filter((battle) => battle.status === 'completed').length
    },
    sides: {
      A: buildSideSummary({ war, sideKey: 'A', casualtyStats, forces, unMandate }),
      B: buildSideSummary({ war, sideKey: 'B', casualtyStats, forces, unMandate })
    },
    unMandate,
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
