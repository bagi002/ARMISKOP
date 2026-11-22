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

// Igraci svih partija jednim upitom, sa brojem drzava koje svaki vodi.
async function listPlayersBySimulation() {
  const rows = await all(`
    SELECT p.id, p.simulation_id, p.name, p.color,
      (SELECT COUNT(*) FROM simulation_states ss WHERE ss.player_id = p.id AND ss.is_un_entity = 0 AND ss.absorbed_into_state_id IS NULL) AS state_count
    FROM simulation_players p
    ORDER BY p.simulation_id ASC, p.seat_order ASC, p.id ASC;
  `);
  const bySimulation = new Map();
  for (const row of rows) {
    const key = Number(row.simulation_id);
    if (!bySimulation.has(key)) bySimulation.set(key, []);
    bySimulation.get(key).push({ id: Number(row.id), name: row.name, color: row.color ?? null, stateCount: Number(row.state_count) });
  }
  return bySimulation;
}

async function saveSimulationMapName(simulationId, mapName) {
  await run('UPDATE simulations SET map_name = ? WHERE id = ?;', [mapName ?? null, simulationId]);
}

export { listSimulations, saveSimulationMapName };
