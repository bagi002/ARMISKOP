import { all, run } from '../../config/database.js';
import { pickPaletteColor } from '../../../../shared/map/index.js';
import { setTitularNationality } from './nationalityCatalogRepository.js';

// Vlade u egzilu koje je osnovala drzava sponzor (REQ-SW-649).
async function listKinMovements(simulationId, sponsorStateId) {
  const rows = await all(
    `SELECT s.id, s.name, s.player_id, s.starting_budget, k.host_state_id FROM simulation_kin_movements k
     INNER JOIN simulation_states s ON s.id = k.movement_state_id
     WHERE k.simulation_id = ? AND k.sponsor_state_id = ? AND s.absorbed_into_state_id IS NULL
     ORDER BY s.id;`,
    [simulationId, sponsorStateId]
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    budget: Number(row.starting_budget) || 0,
    hostStateId: row.host_state_id == null ? null : Number(row.host_state_id),
    playerId: row.player_id === null ? null : Number(row.player_id)
  }));
}

// Dosadasnje uplate sponzora svakoj vladi u egzilu: Map(movementId -> EUR) (REQ-SW-950).
async function loadSponsorFunding(simulationId, sponsorStateId) {
  const rows = await all(
    `SELECT t.to_state_id AS id, SUM(t.principal_amount) AS amount FROM simulation_state_budget_transfers t
     INNER JOIN simulation_kin_movements k ON k.movement_state_id = t.to_state_id AND k.sponsor_state_id = t.from_state_id
     WHERE t.simulation_id = ? AND t.from_state_id = ? AND t.transfer_mode = 'grant' GROUP BY t.to_state_id;`,
    [simulationId, sponsorStateId]
  );
  return new Map(rows.map((row) => [Number(row.id), Number(row.amount) || 0]));
}

// Vlade u egzilu (jos neapsorbovane) koje su osnovale ili sponzorisale date drzave - vide se bez magle (REQ-SW-803).
async function listSponsoredMovementIds(simulationId, sponsorStateIds) {
  const ids = [...new Set((sponsorStateIds ?? []).map(Number))];
  if (!ids.length) return [];
  const rows = await all(
    `SELECT k.movement_state_id AS id FROM simulation_kin_movements k
     INNER JOIN simulation_states s ON s.id = k.movement_state_id
     WHERE k.simulation_id = ? AND k.sponsor_state_id IN (${ids.map(() => '?').join(', ')}) AND s.absorbed_into_state_id IS NULL;`,
    [simulationId, ...ids]
  );
  return rows.map((row) => Number(row.id));
}

// Drzava bez teritorije; vodi je AI ili igrac koji je presao sa sponzora (REQ-SW-706). cities_seeded = 1: ne dobija izmisljene gradove kad dobije zemlju.
// hostStateId: drzava dijaspore zbog koje je vlada osnovana (REQ-SW-657).
// playerId: ko vodi pokret (null = AI, REQ-SW-706).
async function insertKinMovement(simulationId, { name, nationalityId, sponsor, turnNumber, hostStateId = null, playerId = null }) {
  const used = (await all('SELECT color FROM simulation_states WHERE simulation_id = ? AND color IS NOT NULL;', [simulationId]))
    .map((row) => row.color);
  const inserted = await run(
    `INSERT INTO simulation_states (simulation_id, name, starting_budget, territories, is_confederation, color, player_id, cities_seeded)
     VALUES (?, ?, 0, 0, 0, ?, ?, 1);`,
    [simulationId, name, pickPaletteColor(used, used.length), playerId]
  );
  const movementId = Number(inserted.lastID);
  await setTitularNationality(movementId, nationalityId);
  await run(
    `INSERT INTO simulation_kin_movements (movement_state_id, simulation_id, sponsor_state_id, created_turn, host_state_id)
     VALUES (?, ?, ?, ?, ?);`,
    [movementId, simulationId, sponsor.id, turnNumber, hostStateId]
  );
  return { id: movementId, name, budget: 0, hostStateId: hostStateId == null ? null : Number(hostStateId), playerId };
}

// Ujedinjenjem sponzora veza prelazi na domacina; pokret koji je sam domacin vise nema sponzora.
async function transferKinSponsorship(simulationId, hostId, absorbedId) {
  await run(
    'DELETE FROM simulation_kin_movements WHERE simulation_id = ? AND sponsor_state_id = ? AND movement_state_id = ?;',
    [simulationId, absorbedId, hostId]
  );
  await run(
    'UPDATE simulation_kin_movements SET sponsor_state_id = ? WHERE simulation_id = ? AND sponsor_state_id = ?;',
    [hostId, simulationId, absorbedId]
  );
}

export { insertKinMovement, listKinMovements, listSponsoredMovementIds, loadSponsorFunding, transferKinSponsorship };
