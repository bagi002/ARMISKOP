import { all } from '../config/database.js';

function toPlayerId(row) {
  return row && row.player_id !== null && row.player_id !== undefined ? Number(row.player_id) : null;
}

async function ownerByStateJoin(sql, params) {
  const [row] = await all(sql, params);
  return toPlayerId(row);
}

function findStatePlayer(simulationId, stateId) {
  return ownerByStateJoin(
    'SELECT player_id FROM simulation_states WHERE simulation_id = ? AND id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId, stateId]
  );
}

// Da li je stateId konfederacija i da li igrac vodi bar jednu njenu clanicu (REQ-SW-651).
async function playerOwnsConfederationMember(simulationId, confederationStateId, playerId) {
  if (!Number.isInteger(playerId) || playerId <= 0) return false;
  const [conf] = await all(
    `SELECT id FROM simulation_states
     WHERE simulation_id = ? AND id = ? AND is_confederation = 1
       AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;`,
    [simulationId, confederationStateId]
  );
  if (!conf) return false;
  const [row] = await all(
    `SELECT ss.id FROM simulation_confederation_members link
     INNER JOIN simulation_states ss ON ss.id = link.member_state_id
     WHERE link.simulation_id = ? AND link.confederation_state_id = ?
       AND ss.player_id = ? AND ss.absorbed_into_state_id IS NULL
     LIMIT 1;`,
    [simulationId, confederationStateId, playerId]
  );
  return Boolean(row);
}

function findArmyPlayer(simulationId, armyId) {
  return ownerByStateJoin(
    `SELECT ss.player_id FROM simulation_armies sa
     INNER JOIN simulation_states ss ON ss.id = sa.state_id
     WHERE sa.simulation_id = ? AND sa.id = ?;`,
    [simulationId, armyId]
  );
}

// Grad uvek kontrolise drzava koja ga trenutno drzi (kod okupacije to je okupator).
function findCityPlayer(simulationId, cityId) {
  return ownerByStateJoin(
    `SELECT ss.player_id FROM simulation_cities sc
     INNER JOIN simulation_states ss ON ss.id = sc.state_id
     WHERE sc.simulation_id = ? AND sc.id = ?;`,
    [simulationId, cityId]
  );
}

// Igrac konfederacije ciji je clan vlasnik grada (ulaganje koje placa konfederacija, REQ-SW-461).
function findCityConfederationPlayer(simulationId, cityId) {
  return ownerByStateJoin(
    `SELECT conf.player_id FROM simulation_cities sc
     INNER JOIN simulation_confederation_members link ON link.member_state_id = sc.state_id
     INNER JOIN simulation_states conf ON conf.id = link.confederation_state_id
     WHERE sc.simulation_id = ? AND sc.id = ?;`,
    [simulationId, cityId]
  );
}

function findProcurementPlayer(table, simulationId, rowId) {
  return ownerByStateJoin(
    `SELECT ss.player_id FROM ${table} pr
     INNER JOIN simulation_states ss ON ss.id = pr.state_id
     WHERE pr.simulation_id = ? AND pr.id = ?;`,
    [simulationId, rowId]
  );
}

function findNegotiationPlayer(simulationId, negotiationId) {
  return findProcurementPlayer('simulation_procurement_negotiations', simulationId, negotiationId);
}

function findContractPlayer(simulationId, contractId) {
  return findProcurementPlayer('simulation_procurement_contracts', simulationId, contractId);
}

function findTenderPlayer(simulationId, tenderId) {
  return findProcurementPlayer('simulation_procurement_tenders', simulationId, tenderId);
}

// Jedinicom poslatom savezniku upravlja igrac posiljaoca (REQ-SW-937).
async function listGroupPlayers(simulationId, groupIds) {
  if (groupIds.length === 0) return [];
  const rows = await all(
    `SELECT sag.id, ss.player_id FROM simulation_army_groups sag
     INNER JOIN simulation_armies sa ON sa.id = sag.army_id
     LEFT JOIN simulation_allied_deployments dep ON dep.group_id = sag.id AND dep.status = 'active'
     INNER JOIN simulation_states ss ON ss.id = COALESCE(dep.sender_state_id, sa.state_id)
     WHERE sag.simulation_id = ? AND sag.id IN (${groupIds.map(() => '?').join(',')});`,
    [simulationId, ...groupIds]
  );
  if (rows.length !== new Set(groupIds).size) return [null];
  return rows.map(toPlayerId);
}

async function listWarParticipantOwners(simulationId, warId) {
  const rows = await all(
    `SELECT swp.id, swp.state_id, swp.side, swp.status, ss.player_id FROM simulation_war_participants swp
     LEFT JOIN simulation_states ss ON ss.id = swp.state_id
     WHERE swp.simulation_id = ? AND swp.war_id = ?;`,
    [simulationId, warId]
  );
  return rows.map((row) => ({
    participantId: Number(row.id),
    stateId: row.state_id === null ? null : Number(row.state_id),
    side: row.side,
    active: row.status === 'active',
    playerId: toPlayerId(row)
  }));
}

async function findBattleParticipants(simulationId, warId, battleId) {
  const [row] = await all(
    `SELECT attacker_participant_id, defender_participant_id FROM simulation_battles
     WHERE simulation_id = ? AND war_id = ? AND id = ?;`,
    [simulationId, warId, battleId]
  );
  return row ? [Number(row.attacker_participant_id), Number(row.defender_participant_id)] : [];
}

async function findBattleWarSides(simulationId, warId, battleId) {
  const [row] = await all(
    'SELECT attacker_side FROM simulation_battles WHERE simulation_id = ? AND war_id = ? AND id = ?;',
    [simulationId, warId, battleId]
  );
  if (!row) return null;
  return { attacker: row.attacker_side, defender: row.attacker_side === 'A' ? 'B' : 'A' };
}

async function findWarSideNames(simulationId, warId) {
  const [row] = await all('SELECT side_a_name, side_b_name FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [
    simulationId,
    warId
  ]);
  return row ? { A: row.side_a_name, B: row.side_b_name } : null;
}

export {
  findArmyPlayer,
  findBattleParticipants,
  findBattleWarSides,
  findWarSideNames,
  findCityConfederationPlayer,
  findCityPlayer,
  findContractPlayer,
  findNegotiationPlayer,
  findStatePlayer,
  listGroupPlayers,
  listWarParticipantOwners,
  playerOwnsConfederationMember,
  findTenderPlayer
};
