import { all, run } from '../../config/database.js';

// Evidencija jedinica poslatih savezniku (REQ-SW-936). Aktivan zapis = posiljalac komanduje jedinicom koja je
// u posebnoj vojsci primaoca (simulation_armies.is_allied_deployment = 1).
const DEPLOYMENT_SQL = `
  SELECT d.*, s.name AS sender_name, r.name AS recipient_name, src.name AS source_army_name,
    g.army_id, g.name AS group_name, g.personnel, g.map_cell,
    (SELECT COALESCE(SUM(w.quantity), 0) FROM simulation_army_weapon_stacks w WHERE w.group_id = d.group_id) AS weapon_count,
    (SELECT e.battle_id FROM simulation_battle_engagements e WHERE e.group_id = d.group_id AND e.status = 'active' LIMIT 1) AS battle_id
  FROM simulation_allied_deployments d
  INNER JOIN simulation_states s ON s.id = d.sender_state_id
  INNER JOIN simulation_states r ON r.id = d.recipient_state_id
  LEFT JOIN simulation_armies src ON src.id = d.source_army_id
  LEFT JOIN simulation_army_groups g ON g.id = d.group_id`;

const toId = (value) => (value === null || value === undefined ? null : Number(value));

function mapDeployment(row) {
  return {
    id: Number(row.id),
    senderStateId: Number(row.sender_state_id),
    senderName: row.sender_name,
    recipientStateId: Number(row.recipient_state_id),
    recipientName: row.recipient_name,
    sourceArmyId: toId(row.source_army_id),
    sourceArmyName: row.source_army_name ?? null,
    sourceParentGroupId: toId(row.source_parent_group_id),
    groupId: toId(row.group_id),
    unitName: row.status === 'active' ? row.group_name ?? row.unit_name : row.unit_name,
    armyId: toId(row.army_id),
    personnel: Number(row.personnel) || 0,
    weaponCount: Number(row.weapon_count) || 0,
    engagedBattleId: toId(row.battle_id),
    startTurn: Number(row.start_turn),
    status: row.status,
    endedTurn: toId(row.ended_turn),
    endReason: row.end_reason ?? null
  };
}

async function listActiveDeployments(simulationId) {
  return (await all(`${DEPLOYMENT_SQL} WHERE d.simulation_id = ? AND d.status = 'active' ORDER BY d.id;`, [simulationId])).map(mapDeployment);
}

async function listSenderDeployments(simulationId, senderStateId, endedLimit = 5) {
  const active = await all(`${DEPLOYMENT_SQL} WHERE d.simulation_id = ? AND d.sender_state_id = ? AND d.status = 'active' ORDER BY d.id;`,
    [simulationId, senderStateId]);
  const ended = await all(`${DEPLOYMENT_SQL} WHERE d.simulation_id = ? AND d.sender_state_id = ? AND d.status <> 'active' ORDER BY d.ended_turn DESC, d.id DESC LIMIT ?;`,
    [simulationId, senderStateId, endedLimit]);
  return { active: active.map(mapDeployment), ended: ended.map(mapDeployment) };
}

async function findDeployment(simulationId, deploymentId) {
  const [row] = await all(`${DEPLOYMENT_SQL} WHERE d.simulation_id = ? AND d.id = ?;`, [simulationId, deploymentId]);
  return row ? mapDeployment(row) : null;
}

// Drzava koja komanduje poslatom jedinicom ili null kada jedinica nije poslata.
async function findDeployedGroupSender(simulationId, groupId) {
  const [row] = await all(
    "SELECT sender_state_id FROM simulation_allied_deployments WHERE simulation_id = ? AND group_id = ? AND status = 'active';",
    [simulationId, groupId]
  );
  return row ? Number(row.sender_state_id) : null;
}

async function insertDeployment(simulationId, record) {
  const result = await run(
    `INSERT INTO simulation_allied_deployments
       (simulation_id, sender_state_id, recipient_state_id, source_army_id, source_parent_group_id, group_id, unit_name, start_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, record.senderStateId, record.recipientStateId, record.sourceArmyId, record.sourceParentGroupId,
      record.groupId, record.unitName, record.startTurn]
  );
  return Number(result.lastID);
}

async function closeDeployment(deployment, { status, reason, turn }) {
  await run(
    "UPDATE simulation_allied_deployments SET status = ?, end_reason = ?, ended_turn = ?, unit_name = ? WHERE id = ? AND status = 'active';",
    [status, reason, turn, deployment.unitName, deployment.id]
  );
}

// Plate i odrzavanje poslate jedinice placa vojska posiljaoca iz koje je otisla (REQ-SW-939); ako te vojske nema,
// prva vojska posiljaoca. Map(groupId -> { armyId, stateId, armyName }); bez vojske posiljaoca placa primalac.
async function loadDeploymentPayers(simulationId) {
  const rows = await all(
    `SELECT d.group_id, a.id AS army_id, a.state_id, a.name FROM simulation_allied_deployments d
     INNER JOIN simulation_armies a ON a.id = COALESCE(d.source_army_id,
       (SELECT MIN(own.id) FROM simulation_armies own WHERE own.state_id = d.sender_state_id AND own.is_allied_deployment = 0))
     WHERE d.simulation_id = ? AND d.status = 'active' AND d.group_id IS NOT NULL;`,
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.group_id), { armyId: Number(row.army_id), stateId: Number(row.state_id), armyName: row.name }]));
}

export {
  closeDeployment,
  findDeployedGroupSender,
  findDeployment,
  insertDeployment,
  listActiveDeployments,
  listSenderDeployments,
  loadDeploymentPayers
};
