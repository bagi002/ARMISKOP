import { all } from '../../config/database.js';
import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { ENGINEER_CAREER_TURNS } from '../../../../shared/education/index.js';
import {
  MINISTER_RETIRED_KIND,
  buildMinisterRetirementSummary,
  resolvePendingExpiry,
  resolvePostLabel
} from '../../../../shared/government/index.js';
import { getSimulationMode } from '../simulationPlayerRepository.js';
import { insertPendingDecision } from './pendingDecisionRepository.js';

// Depesa o penziji ministra (REQ-SW-1181): ide drzavi igraca (Samostalna/Mrezna igra) ili svakoj drzavi
// kad nema AI drzava (GM partije), kao i ostale depese koje se samo procitaju.
async function listRecipientStateIds(simulationId, stateIds) {
  if (stateIds.length === 0) return new Set();
  const placeholders = stateIds.map(() => '?').join(', ');
  const rows = await all(
    `SELECT id, player_id FROM simulation_states
      WHERE simulation_id = ? AND absorbed_into_state_id IS NULL AND COALESCE(is_un_entity, 0) = 0
        AND id IN (${placeholders});`,
    [simulationId, ...stateIds]
  );
  const everyState = !resolveModeCapabilities(await getSimulationMode(simulationId)).aiStatesWithoutPlayer;
  return new Set(rows.filter((row) => everyState || row.player_id !== null).map((row) => Number(row.id)));
}

// retired: [{ stateId, post, engineer }] za funkcije upraznjene penzijom u potezu turnNumber.
async function insertMinisterRetirementNotices(simulationId, turnNumber, retired) {
  const recipients = await listRecipientStateIds(simulationId, [...new Set(retired.map((entry) => entry.stateId))]);
  let inserted = 0;
  for (const { stateId, post, engineer } of retired) {
    if (!recipients.has(stateId)) continue;
    const payload = {
      engineerId: engineer.id,
      fullName: `${engineer.firstName} ${engineer.lastName}`,
      post,
      postLabel: resolvePostLabel(post),
      reason: 'penzija',
      careerTurns: ENGINEER_CAREER_TURNS,
      turn: turnNumber
    };
    await insertPendingDecision({
      simulationId,
      stateId,
      post,
      optionKey: `${post}.retirement`,
      kind: MINISTER_RETIRED_KIND,
      payload,
      summary: buildMinisterRetirementSummary(payload),
      createdTurn: turnNumber,
      expiresTurn: resolvePendingExpiry(turnNumber)
    });
    inserted += 1;
  }
  return inserted;
}

export { insertMinisterRetirementNotices };
