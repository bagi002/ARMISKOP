import { all } from '../../config/database.js';
import { listAiControlledStateIds, usesAiStates } from '../multiplayer/aiStateControl.js';

// Vlade u egzilu koje vodi AI (bez igraca).
async function listDrivenExiles(simulationId, exileStateIds) {
  if (await usesAiStates(simulationId)) {
    const ai = await listAiControlledStateIds(simulationId);
    return [...exileStateIds].filter((id) => ai.has(id));
  }
  const rows = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NULL AND absorbed_into_state_id IS NULL;', [simulationId]);
  const free = new Set(rows.map((row) => Number(row.id)));
  return [...exileStateIds].filter((id) => free.has(id));
}

export { listDrivenExiles };
