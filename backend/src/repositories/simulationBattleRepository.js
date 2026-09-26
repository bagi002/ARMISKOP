import { run } from '../config/database.js';
import { validationError } from '../services/warErrors.js';
import { insertEngagements, resolveSideEngagementPlan } from './simulationBattleEngagementRepository.js';
import { resolveTerritorialActor } from './simulationBattleTerritorialActor.js';
import { resolveConfederationMembersById } from './simulationConfederationWarRepository.js';
import {
  ensureBattleCooldown,
  ensureSideStrength,
  resolveLeadingParticipant,
  validateTerritoryReservations
} from './simulationBattleValidation.js';
import {
  ensureSingleUnContingentSide,
  ensureUnContingentMatchesBattleSide,
  findUnEntityState
} from './simulationBattleUnContingentRepository.js';
import { listWarParticipantRows } from './simulationWarSharedRepository.js';
import { resolveBattleMapPlacement } from './simulationBattleMapPlacementRepository.js';
import { updateBattleMapPlacement } from './simulationMapRepository.js';
import { ensureWarAllowsNewBattle } from './simulationWarCeasefireRepository.js';
import { bumpWarVersion, loadActiveBattleContext, loadActiveWarContext, withTransaction } from './simulationWarWriteHelpers.js';

async function insertBattle(simulationId, warId, payload, leadingActors, territorialActors, simulation) {
  const insertResult = await run(
    `
      INSERT INTO simulation_battles (
        simulation_id,
        war_id,
        name,
        status,
        attacker_participant_id,
        defender_participant_id,
        attacker_side,
        attacker_state_id,
        defender_state_id,
        attacker_state_name,
        defender_state_name,
        attacker_territorial_state_name,
        defender_territorial_state_name,
        target_territory,
        backline_territory,
        front_position,
        created_turn_number,
        created_year,
        created_month
      )
      VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?);
    `,
    [
      simulationId,
      warId,
      payload.name,
      Number(leadingActors.attacker.id),
      Number(leadingActors.defender.id),
      leadingActors.attacker.side,
      territorialActors.attacker.stateId,
      territorialActors.defender.stateId,
      leadingActors.attacker.state_name_snapshot,
      leadingActors.defender.state_name_snapshot,
      territorialActors.attacker.name,
      territorialActors.defender.name,
      payload.targetTerritory,
      payload.backlineTerritory,
      simulation.turnNumber,
      simulation.currentYear,
      simulation.currentMonth
    ]
  );

  return Number(insertResult.lastID);
}

async function createSimulationBattle(simulationId, warId, payload) {
  return withTransaction(async () => {
    const { simulation, warRow } = await loadActiveWarContext(simulationId, warId, payload.expectedVersion);
    await ensureWarAllowsNewBattle(warId, simulation.turnNumber);
    await ensureBattleCooldown(warRow, simulation);

    const participantRows = await listWarParticipantRows(warId);
    const attacker = resolveLeadingParticipant(participantRows, payload.attackerParticipantId, 'Vodeci napadac');
    const defender = resolveLeadingParticipant(participantRows, payload.defenderParticipantId, 'Ciljana odbrambena drzava');

    if (attacker.side === defender.side) {
      throw validationError('Vodeci akteri moraju biti na suprotnim stranama rata.', 'leading_actors_same_side');
    }

    const leadingActors = { attacker, defender };
    const membersByConfederationId = await resolveConfederationMembersById(simulationId);
    const territorialActors = {
      attacker: await resolveTerritorialActor({
        simulationId,
        participantRow: attacker,
        participantRows,
        territorialStateId: payload.attackerTerritorialStateId,
        membersByConfederationId,
        roleLabel: 'Vodeci napadac'
      }),
      defender: await resolveTerritorialActor({
        simulationId,
        participantRow: defender,
        participantRows,
        territorialStateId: payload.defenderTerritorialStateId,
        membersByConfederationId,
        roleLabel: 'Ciljana odbrambena strana'
      })
    };

    if (territorialActors.attacker.stateId === territorialActors.defender.stateId) {
      throw validationError(
        'Teritorijalni nosilac napada i odbrane ne moze biti ista drzava.',
        'territorial_actors_equal'
      );
    }

    await validateTerritoryReservations(simulationId, payload, territorialActors);
    const mapPlacement = await resolveBattleMapPlacement(simulationId, payload, territorialActors);

    const activeParticipantRows = participantRows.filter((participant) => participant.status === 'active');
    const unEntity = await findUnEntityState(simulationId);
    const attackerPlan = await resolveSideEngagementPlan({
      simulationId,
      sideLabel: 'Napadacka strana',
      participantRows: activeParticipantRows.filter((participant) => participant.side === attacker.side),
      selectedGroupIds: payload.attackerGroupIds,
      unContingent: unEntity ? { ...unEntity, supportParticipant: attacker } : null
    });
    const defenderPlan = await resolveSideEngagementPlan({
      simulationId,
      sideLabel: 'Odbrambena strana',
      participantRows: activeParticipantRows.filter((participant) => participant.side === defender.side),
      selectedGroupIds: payload.defenderGroupIds,
      unContingent: unEntity ? { ...unEntity, supportParticipant: defender } : null
    });

    ensureSingleUnContingentSide({
      attackerEngagements: attackerPlan.engagements,
      defenderEngagements: defenderPlan.engagements
    });

    ensureSideStrength('Napadacka strana', attackerPlan.strength);
    ensureSideStrength('Odbrambena strana', defenderPlan.strength);

    const battleId = await insertBattle(simulationId, warId, payload, leadingActors, territorialActors, simulation);
    if (mapPlacement) await updateBattleMapPlacement(battleId, mapPlacement);
    await insertEngagements(simulationId, battleId, 'attacker', attackerPlan.engagements, simulation.turnNumber);
    await insertEngagements(simulationId, battleId, 'defender', defenderPlan.engagements, simulation.turnNumber);
    await run('UPDATE simulation_wars SET last_battle_turn_number = ? WHERE id = ?;', [simulation.turnNumber, warId]);
    await bumpWarVersion(warId);

    return battleId;
  });
}

async function addBattleReinforcements(simulationId, warId, battleId, payload) {
  return withTransaction(async () => {
    const { simulation, battleRow } = await loadActiveBattleContext(simulationId, warId, battleId, payload.expectedVersion);
    const participantRows = await listWarParticipantRows(warId);
    const attackerSide = battleRow.attacker_side;
    const targetWarSide = payload.side === 'attacker' ? attackerSide : attackerSide === 'A' ? 'B' : 'A';
    const leadingParticipantId = Number(
      payload.side === 'attacker' ? battleRow.attacker_participant_id : battleRow.defender_participant_id
    );
    const supportParticipant = participantRows.find((participant) => Number(participant.id) === leadingParticipantId);
    const unEntity = await findUnEntityState(simulationId);

    const plan = await resolveSideEngagementPlan({
      simulationId,
      sideLabel: payload.side === 'attacker' ? 'Napadacka strana' : 'Odbrambena strana',
      participantRows: participantRows.filter(
        (participant) => participant.status === 'active' && participant.side === targetWarSide
      ),
      selectedGroupIds: payload.groupIds,
      unContingent: unEntity && supportParticipant ? { ...unEntity, supportParticipant } : null
    });

    await ensureUnContingentMatchesBattleSide(battleId, payload.side, plan.engagements);

    await insertEngagements(simulationId, battleId, payload.side, plan.engagements, simulation.turnNumber);
    await run('UPDATE simulation_battles SET version = version + 1 WHERE id = ?;', [battleId]);

    return Number(battleRow.id);
  });
}

export { addBattleReinforcements, createSimulationBattle };
