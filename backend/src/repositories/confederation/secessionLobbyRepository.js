import { all } from '../../config/database.js';

// Ulazi lobiranja republike u ratu za nezavisnost (Issue #322, REQ-SW-847).

// Druge republike iste konfederacije: sadasnje clanice i republike iz ranijih kriza nezavisnosti (bez upijenih drzava).
async function listLobbyRepublicIds(simulationId, confederationStateId, republicStateId) {
  const rows = await all(
    `SELECT m.member_state_id AS state_id FROM simulation_confederation_members m
      WHERE m.simulation_id = ? AND m.confederation_state_id = ?
     UNION
     SELECT c.republic_state_id AS state_id FROM simulation_independence_crises c
      WHERE c.simulation_id = ? AND c.confederation_state_id = ?;`,
    [simulationId, confederationStateId, simulationId, confederationStateId]
  );
  const ids = rows.map((row) => Number(row.state_id)).filter((id) => id && id !== Number(republicStateId));
  if (!ids.length) return [];
  const alive = await all(
    `SELECT id FROM simulation_states
      WHERE simulation_id = ? AND absorbed_into_state_id IS NULL AND id IN (${ids.map(() => '?').join(', ')});`,
    [simulationId, ...ids]
  );
  return alive.map((row) => Number(row.id)).sort((left, right) => left - right);
}

// Usvojene (neopozvane) rezolucije UN u ovom ratu: mandat UN vojske za stranu republike i mirovna misija.
async function loadUnWarSupport(simulationId, warId, republicSide) {
  const rows = await all(
    `SELECT war_mandate_war_id, war_mandate_side, peacekeeping_war_id FROM simulation_un_resolutions
      WHERE simulation_id = ? AND status = 'adopted' AND COALESCE(is_revoked, 0) = 0
        AND (war_mandate_war_id = ? OR peacekeeping_war_id = ?);`,
    [simulationId, Number(warId), Number(warId)]
  );
  return {
    unMandate: rows.some((row) => Number(row.war_mandate_war_id) === Number(warId) && row.war_mandate_side === republicSide),
    unPeacekeeping: rows.some((row) => Number(row.peacekeeping_war_id) === Number(warId))
  };
}

// Aktivan rat za nezavisnost u kojem drzava ratuje kao republika: { crisis, warId } ili null.
async function findRepublicSecessionWar(simulationId, republicStateId) {
  const [row] = await all(
    `SELECT c.id, c.confederation_state_id, c.war_id FROM simulation_independence_crises c
      INNER JOIN simulation_wars w ON w.id = c.war_id AND w.status = 'active'
      WHERE c.simulation_id = ? AND c.republic_state_id = ? AND c.status = 'war'
      ORDER BY c.id DESC LIMIT 1;`,
    [simulationId, Number(republicStateId)]
  );
  if (!row) return null;
  return { crisisId: Number(row.id), confederationStateId: Number(row.confederation_state_id), warId: Number(row.war_id) };
}

export { findRepublicSecessionWar, listLobbyRepublicIds, loadUnWarSupport };
