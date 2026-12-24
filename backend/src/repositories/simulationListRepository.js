import { normalizeGameMode } from '../../../shared/game/gameModes.js';
import { all, run } from '../config/database.js';
import { normalizeSimulationRow } from '../models/simulationModel.js';

// Lista partija za ekran "Ucitaj partiju" (REQ-SW-584): mod, mapa, potez, igraci i vrijeme posljednjeg poteza.
// Partija koja jos nema obracunat potez se racuna od trenutka kreiranja.
async function listSimulations() {
  const simulationRows = await all(
    `
      SELECT
        s.id, s.name, s.start_year, s.current_year, s.current_month, s.turn_number, s.mode, s.created_at,
        s.map_name, COALESCE(s.last_turn_at, s.created_at) AS last_played_at,
        (SELECT COUNT(*) FROM simulation_states ss WHERE ss.simulation_id = s.id AND ss.is_un_entity = 0 AND ss.absorbed_into_state_id IS NULL) AS state_count,
        (SELECT COUNT(*) FROM simulation_armies sa WHERE sa.simulation_id = s.id) AS army_count
      FROM simulations s
      ORDER BY last_played_at DESC, s.id DESC;
    `
  );
  const players = await listPlayersBySimulation();

  return simulationRows.map((row) => ({
    ...normalizeSimulationRow(row, [], [], []),
    mode: normalizeGameMode(row.mode),
    mapName: row.map_name ?? null,
    lastPlayedAt: row.last_played_at,
    players: players.get(Number(row.id)) ?? []
  }));
}

// Igraci svih partija sa drzavama koje vode i njihovom kasom, jednim upitom za cijeli spisak (REQ-SW-1460).
async function listPlayersBySimulation() {
  const rows = await all(`
    SELECT p.id, p.simulation_id, p.name, p.color, ss.id AS state_id, ss.name AS state_name, ss.starting_budget
    FROM simulation_players p
    LEFT JOIN simulation_states ss ON ss.simulation_id = p.simulation_id AND ss.player_id = p.id AND ss.is_un_entity = 0 AND ss.absorbed_into_state_id IS NULL
    ORDER BY p.simulation_id ASC, p.seat_order ASC, p.id ASC, ss.id ASC;
  `);
  const players = new Map();
  const bySimulation = new Map();
  for (const row of rows) {
    if (!players.has(row.id)) {
      const player = { id: Number(row.id), name: row.name, color: row.color ?? null, stateCount: 0, states: [] };
      players.set(row.id, player);
      const key = Number(row.simulation_id);
      if (!bySimulation.has(key)) bySimulation.set(key, []);
      bySimulation.get(key).push(player);
    }
    if (row.state_id === null) continue;
    const player = players.get(row.id);
    player.states.push({ id: Number(row.state_id), name: row.state_name, treasury: Number(row.starting_budget) || 0 });
    player.stateCount += 1;
  }
  return bySimulation;
}

async function saveSimulationMapName(simulationId, mapName) {
  await run('UPDATE simulations SET map_name = ? WHERE id = ?;', [mapName ?? null, simulationId]);
}

export { listSimulations, saveSimulationMapName };
