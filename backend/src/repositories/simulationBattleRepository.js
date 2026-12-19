import { run } from '../config/database.js';
import { parseJson } from '../models/simulationMapModel.js';
import { insertEngagements, resolveSideEngagementPlan } from './simulationBattleEngagementRepository.js';
import {
  ensureUnContingentMatchesBattleSide,
  loadUnContingentContext,
  resolveSideUnContingent
} from './simulationBattleUnContingentRepository.js';
import { listWarParticipantRows } from './simulationWarSharedRepository.js';
import { loadActiveBattleContext, withTransaction } from './simulationWarWriteHelpers.js';
import { createSimulationBattle } from './simulationBattleCreateRepository.js';

// Bez sopstvene transakcije: poziva se i iz obracuna poteza (pridruzivanje bici kretanjem, REQ-SW-349).
async function applyBattleReinforcements(simulationId, warId, battleId, payload) {
  {
    const { simulation, battleRow } = await loadActiveBattleContext(simulationId, warId, battleId, payload.expectedVersion);
    const participantRows = await listWarParticipantRows(warId);
    const attackerSide = battleRow.attacker_side;
    const targetWarSide = payload.side === 'attacker' ? attackerSide : attackerSide === 'A' ? 'B' : 'A';
    const leadingParticipantId = Number(
      payload.side === 'attacker' ? battleRow.attacker_participant_id : battleRow.defender_participant_id
    );
    const supportParticipant = participantRows.find((participant) => Number(participant.id) === leadingParticipantId);
    const sideLabel = payload.side === 'attacker' ? 'Napadačka strana' : 'Odbrambena strana';

    const plan = await resolveSideEngagementPlan({
      simulationId,
      sideLabel,
      participantRows: participantRows.filter(
        (participant) => participant.status === 'active' && participant.side === targetWarSide
      ),
      selectedGroupIds: payload.groupIds,
      unContingent: await resolveSideUnContingent({
        simulationId,
        context: await loadUnContingentContext(simulationId, warId),
        warSide: targetWarSide,
        role: payload.side,
        supportParticipant,
        selectedGroupIds: payload.groupIds,
        sideLabel,
        defenderStateId: Number(battleRow.defender_state_id),
        targetCells: parseJson(battleRow.map_target_cells, [])
      })
    });

    await ensureUnContingentMatchesBattleSide(battleId, payload.side, plan.engagements);

    await insertEngagements(simulationId, battleId, payload.side, plan.engagements, simulation.turnNumber);
    await run('UPDATE simulation_battles SET version = version + 1 WHERE id = ?;', [battleId]);

    return Number(battleRow.id);
  }
}

async function addBattleReinforcements(simulationId, warId, battleId, payload) {
  return withTransaction(() => applyBattleReinforcements(simulationId, warId, battleId, payload));
}

export { addBattleReinforcements, applyBattleReinforcements, createSimulationBattle };
