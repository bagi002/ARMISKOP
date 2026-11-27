import { resolveExileControl } from '../../../../shared/government/index.js';
import { run } from '../../config/database.js';
import { enableStateFullAi } from '../defense/defenseAiBootstrapService.js';

// Ko vodi novu vladu u egzilu (REQ-SW-706); poziva se unutar transakcije osnivanja.
// Jednu od dvije drzave uvijek vodi AI: ili pokret (podrazumijevano) ili sponzor kada igrac pređe na pokret.
async function applyExileControl(simulationId, { sponsor, movement, control, turnNumber }) {
  const decision = resolveExileControl({ control, sponsorPlayerId: sponsor.playerId });
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [decision.movementPlayerId, movement.id]);
  if (decision.movementAi) await enableStateFullAi(simulationId, movement.id, turnNumber);
  if (decision.sponsorAi) {
    await run('UPDATE simulation_states SET player_id = NULL WHERE id = ?;', [sponsor.id]);
    await enableStateFullAi(simulationId, sponsor.id, turnNumber);
  }
  return { playerId: decision.movementPlayerId, control: decision.mode };
}

export { applyExileControl };
