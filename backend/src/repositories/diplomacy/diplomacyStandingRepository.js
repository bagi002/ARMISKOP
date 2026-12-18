import { all } from '../../config/database.js';

// Polozaj drzava za ogranicenja sporazuma (REQ-SW-908 / REQ-SW-909, Issue #393).
// Map(stateId -> standing) za sve drzave simulacije (bez UN entiteta i pripojenih drzava).

async function loadHeldStateIds(simulationId) {
  const [row] = await all('SELECT holders FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  if (!row?.holders) return null;
  try {
    const holders = JSON.parse(row.holders);
    return new Set((Array.isArray(holders) ? holders : []).filter((id) => id !== null).map(Number));
  } catch {
    return null;
  }
}

// Drzava je "stupila na scenu" ako sada drzi teritoriju ili ju je drzala u nekom snimku poteza.
async function loadEverHeldStateIds(simulationId) {
  const rows = await all(
    'SELECT DISTINCT state_id FROM simulation_state_turn_stats WHERE simulation_id = ? AND territory > 0;',
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.state_id)));
}

async function loadDiplomacyStandings(simulationId) {
  const [states, held, everHeld, sponsors, members] = await Promise.all([
    all(
      `SELECT id, name, is_confederation FROM simulation_states
        WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;`,
      [simulationId]
    ),
    loadHeldStateIds(simulationId),
    loadEverHeldStateIds(simulationId),
    all('SELECT movement_state_id, sponsor_state_id FROM simulation_kin_movements WHERE simulation_id = ?;', [simulationId]),
    all(
      `SELECT m.member_state_id, m.confederation_state_id, m.foreign_autonomy, kf.name AS confederation_name
         FROM simulation_confederation_members m
         INNER JOIN simulation_states kf ON kf.id = m.confederation_state_id
        WHERE m.simulation_id = ?;`,
      [simulationId]
    )
  ]);
  const names = new Map(states.map((row) => [Number(row.id), row.name]));
  const sponsorOf = new Map(sponsors.map((row) => [Number(row.movement_state_id), Number(row.sponsor_state_id)]));
  const membership = new Map(members.map((row) => [Number(row.member_state_id), row]));
  const standings = new Map();
  for (const row of states) {
    const stateId = Number(row.id);
    const member = membership.get(stateId);
    const isConfederation = Number(row.is_confederation) === 1;
    // Bez mape (stare partije) niko nije "van scene"; KF nema sopstvenu teritoriju pa nikad nije van scene.
    const notYetEmerged = Boolean(held) && !isConfederation && !held.has(stateId) && !everHeld.has(stateId);
    const patronId = sponsorOf.get(stateId) ?? null;
    const patronKf = patronId !== null ? membership.get(patronId)?.confederation_state_id : null;
    standings.set(stateId, {
      stateId,
      name: row.name,
      notYetEmerged,
      patronIds: [patronId, patronKf].filter((id) => id !== null && id !== undefined).map(Number),
      patronName: patronId !== null ? names.get(patronId) ?? null : null,
      confederationId: member ? Number(member.confederation_state_id) : null,
      confederationName: member?.confederation_name ?? null,
      foreignAutonomy: member?.foreign_autonomy ?? null
    });
  }
  return standings;
}

export { loadDiplomacyStandings };
