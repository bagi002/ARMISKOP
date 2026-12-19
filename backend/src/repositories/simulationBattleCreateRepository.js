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
  loadUnContingentContext,
  resolveSideUnContingent
} from './simulationBattleUnContingentRepository.js';
import { listWarParticipantRows } from './simulationWarSharedRepository.js';
import { resolveBattleMapPlacement } from './simulationBattleMapPlacementRepository.js';
import { updateBattleMapPlacement } from './simulationMapRepository.js';
import { ensureWarAllowsNewBattle } from './simulationWarCeasefireRepository.js';
import { ensureNoNonAggressionConflict } from './simulationPeaceObligationRepository.js';
import { bumpWarVersion, loadActiveWarContext, withTransaction } from './simulationWarWriteHelpers.js';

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

    await ensureNoNonAggressionConflict(
      simulationId,
      [attacker.state_id, territorialActors.attacker.stateId],
      [defender.state_id, territorialActors.defender.stateId],
      'Pokretanje bitke'
    );
    await validateTerritoryReservations(simulationId, payload, territorialActors);
    const mapPlacement = await resolveBattleMapPlacement(simulationId, payload, territorialActors);

    const activeParticipantRows = participantRows.filter((participant) => participant.status === 'active');
    const unContext = await loadUnContingentContext(simulationId, warId);
    const buildSidePlan = async (sideLabel, role, leader, selectedGroupIds) => resolveSideEngagementPlan({
      simulationId,
      sideLabel,
      participantRows: activeParticipantRows.filter((participant) => participant.side === leader.side),
      selectedGroupIds,
      unContingent: await resolveSideUnContingent({
        simulationId, context: unContext, warSide: leader.side, role, supportParticipant: leader, selectedGroupIds, sideLabel,
        defenderStateId: territorialActors.defender.stateId, targetCells: mapPlacement?.targetCells
      })
    });
    const attackerPlan = await buildSidePlan('Napadačka strana', 'attacker', attacker, payload.attackerGroupIds);
    const isUndefended = payload.defenderGroupIds.length === 0;
    const defenderPlan = isUndefended
      ? { engagements: [], strength: null }
      : await buildSidePlan('Odbrambena strana', 'defender', defender, payload.defenderGroupIds);

    ensureSingleUnContingentSide({
      attackerEngagements: attackerPlan.engagements,
      defenderEngagements: defenderPlan.engagements
    });

    ensureSideStrength('Napadačka strana', attackerPlan.strength);
    if (!isUndefended) ensureSideStrength('Odbrambena strana', defenderPlan.strength);

    const battleId = await insertBattle(simulationId, warId, payload, leadingActors, territorialActors, simulation);
    if (mapPlacement) await updateBattleMapPlacement(battleId, mapPlacement);
    await insertEngagements(simulationId, battleId, 'attacker', attackerPlan.engagements, simulation.turnNumber);
    await insertEngagements(simulationId, battleId, 'defender', defenderPlan.engagements, simulation.turnNumber);
    await run('UPDATE simulation_wars SET last_battle_turn_number = ? WHERE id = ?;', [simulation.turnNumber, warId]);
    await bumpWarVersion(warId);

    return battleId;
  });
}

export { createSimulationBattle, insertBattle };
