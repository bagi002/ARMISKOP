import { all, run } from '../../config/database.js';

// Izbor republike poslije mirnog raspuštanja KF (REQ-SW-1319): jedan zapis po igraču, null kad izbora nema.
async function findDissolutionChoice(simulationId, playerId) {
  const [row] = await all(
    'SELECT dissolution_choice_json FROM simulation_players WHERE simulation_id = ? AND id = ?;',
    [simulationId, playerId]
  );
  if (!row?.dissolution_choice_json) return null;
  try {
    return JSON.parse(row.dissolution_choice_json);
  } catch {
    return null;
  }
}

async function saveDissolutionChoice(simulationId, playerId, choice) {
  await run(
    'UPDATE simulation_players SET dissolution_choice_json = ? WHERE simulation_id = ? AND id = ?;',
    [choice ? JSON.stringify(choice) : null, simulationId, playerId]
  );
}

// Bivše članice koje i dalje postoje i nemaju igrača, sa teritorijom za izbor podrazumijevane države.
async function listFreeFormerMembers(simulationId, memberIds) {
  if (!memberIds?.length) return [];
  const rows = await all(
    `SELECT id, name, territories FROM simulation_states
      WHERE simulation_id = ? AND player_id IS NULL AND absorbed_into_state_id IS NULL
        AND id IN (${memberIds.map(() => '?').join(', ')})
      ORDER BY territories DESC, id ASC;`,
    [simulationId, ...memberIds]
  );
  return rows.map((row) => ({ stateId: Number(row.id), name: row.name, territoryKm2: Number(row.territories ?? 0) }));
}

async function findPlayerStateIds(simulationId, playerId) {
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id = ? AND absorbed_into_state_id IS NULL ORDER BY id;',
    [simulationId, playerId]
  );
  return rows.map((row) => Number(row.id));
}

export { findDissolutionChoice, findPlayerStateIds, listFreeFormerMembers, saveDissolutionChoice };
