import { all } from '../config/database.js';

async function findConfederationOfState(simulationId, stateId) {
  const [row] = await all(
    `SELECT c.id, c.name, c.color FROM simulation_confederation_members link
     INNER JOIN simulation_states c ON c.id = link.confederation_state_id
     WHERE link.simulation_id = ? AND link.member_state_id = ?;`,
    [simulationId, stateId]
  );
  return row ? { id: Number(row.id), name: row.name, color: row.color ?? null } : null;
}

// confederationId -> [memberStateId] za sve konfederacije simulacije.
async function loadConfederationMembers(simulationId) {
  const rows = await all(
    'SELECT confederation_state_id, member_state_id FROM simulation_confederation_members WHERE simulation_id = ?;',
    [simulationId]
  );
  const members = new Map();
  rows.forEach((row) => {
    const confederationId = Number(row.confederation_state_id);
    if (!members.has(confederationId)) members.set(confederationId, []);
    members.get(confederationId).push(Number(row.member_state_id));
  });
  return members;
}

// memberStateId -> confederationId (podrucje trzista inzenjera, REQ-SW-512).
async function loadConfederationOfMembers(simulationId) {
  const confederationOf = new Map();
  (await loadConfederationMembers(simulationId)).forEach((members, confederationId) => {
    members.forEach((memberId) => confederationOf.set(memberId, confederationId));
  });
  return confederationOf;
}

// Drzave u kojima moze da radi clan vlade drzave stateId: ona sama, a za konfederaciju i sve clanice (REQ-SW-512).
async function loadGovernmentWorkStateIds(simulationId, stateId) {
  const members = (await loadConfederationMembers(simulationId)).get(Number(stateId)) ?? [];
  return new Set([Number(stateId), ...members]);
}

// Ostale clanice i savezna drzava iste konfederacije (bez same sebe) — rezervni bazen vlade (REQ-SW-717).
async function loadConfederationPeerWorkStateIds(simulationId, stateId) {
  const confederation = await findConfederationOfState(simulationId, stateId);
  if (!confederation) return new Set();
  const members = (await loadConfederationMembers(simulationId)).get(confederation.id) ?? [];
  return new Set([confederation.id, ...members].filter((id) => id !== Number(stateId)));
}

export {
  findConfederationOfState,
  loadConfederationMembers,
  loadConfederationOfMembers,
  loadConfederationPeerWorkStateIds,
  loadGovernmentWorkStateIds
};
