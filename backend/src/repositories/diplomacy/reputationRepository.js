import { all, run } from '../../config/database.js';
import { REPUTATION_MAX, REPUTATION_MIN, REPUTATION_START } from '../../../../shared/diplomacy/index.js';

// Javna reputacija drzave (REQ-SW-363); bez zapisa vazi pocetna vrijednost.
async function adjustReputation(simulationId, stateId, delta) {
  const change = Number(delta) || 0;
  if (change === 0) return;
  await run(
    `INSERT INTO simulation_reputation (simulation_id, state_id, value)
     VALUES (?, ?, MAX(?, MIN(?, ROUND(? + ?, 2))))
     ON CONFLICT (simulation_id, state_id) DO UPDATE SET value = MAX(?, MIN(?, ROUND(value + ?, 2)));`,
    [simulationId, stateId, REPUTATION_MIN, REPUTATION_MAX, REPUTATION_START, change, REPUTATION_MIN, REPUTATION_MAX, change]
  );
}

async function loadReputationMap(simulationId) {
  const rows = await all('SELECT state_id, value FROM simulation_reputation WHERE simulation_id = ?;', [simulationId]);
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.value)]));
}

function reputationOf(reputationMap, stateId) {
  return reputationMap.get(Number(stateId)) ?? REPUTATION_START;
}

export { adjustReputation, loadReputationMap, reputationOf };
