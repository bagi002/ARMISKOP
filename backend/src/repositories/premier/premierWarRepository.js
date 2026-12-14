import { armyPointsSql } from '../../../../shared/weapons/weaponPoints.js';
import { all } from '../../config/database.js';
import { loadGroupStrengths } from '../general/generalWorldRepository.js';
import { listMovementGroupRows } from '../movement/unitPositionRepository.js';

// Podaci rata i mira premijera (REQ-SW-418..421).
// Aktivni ratovi sa stranama: [{ warId, name, startTurn, sides: { A: [stateId], B: [stateId] }, participants: [{ id, stateId, side }] }].
async function listActiveWarSides(simulationId) {
  const rows = await all(
    `SELECT w.id AS war_id, w.name, w.start_turn_number, p.id AS participant_id, p.state_id, p.side
     FROM simulation_wars w INNER JOIN simulation_war_participants p ON p.war_id = w.id
     WHERE w.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL;`,
    [simulationId]
  );
  const wars = new Map();
  rows.forEach((row) => {
    const warId = Number(row.war_id);
    if (!wars.has(warId)) wars.set(warId, { warId, name: row.name, startTurn: Number(row.start_turn_number), sides: { A: [], B: [] }, participants: [] });
    const war = wars.get(warId);
    war.sides[row.side].push(Number(row.state_id));
    war.participants.push({ id: Number(row.participant_id), stateId: Number(row.state_id), side: row.side });
  });
  return [...wars.values()];
}

// Drzave kojima je stateId mirom predao teritoriju.
async function listPeaceTerritoryReceivers(simulationId, stateId) {
  const rows = await all(
    'SELECT DISTINCT to_state_id FROM simulation_war_peace_territory_movements WHERE simulation_id = ? AND from_state_id = ?;',
    [simulationId, stateId]
  );
  return new Set(rows.map((row) => Number(row.to_state_id)));
}

// Jedinice na mapi sa snagom: [{ stateId, cell, strength }].
async function listMapUnits(simulationId) {
  const strengths = await loadGroupStrengths(simulationId);
  return (await listMovementGroupRows(simulationId))
    .filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1 && row.map_cell !== null)
    .map((row) => ({ stateId: Number(row.state_id), cell: Number(row.map_cell), strength: strengths.get(Number(row.id)) ?? 0 }));
}

// Vojni poeni drzava u poslednjem upisanom potezu.
async function loadLatestArmyPoints(simulationId) {
  const rows = await all(
    `SELECT s.state_id, s.army_points FROM simulation_state_turn_stats s
     WHERE s.simulation_id = ? AND s.turn_number = (SELECT MAX(turn_number) FROM simulation_state_turn_stats WHERE simulation_id = ?);`,
    [simulationId, simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.army_points) || 0]));
}

// Direktni poeni drzave, bez poena clanica koje vec imaju svoj red.
async function loadOwnArmyPoints(simulationId) {
  const rows = await all(
    `SELECT a.state_id, SUM(s.quantity * ${armyPointsSql('s.')}) AS points
     FROM simulation_armies a JOIN simulation_army_weapon_stacks s ON s.army_id = a.id
     WHERE a.simulation_id = ? GROUP BY a.state_id;`, [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.points) || 0]));
}

// Teritorija drzave po potezima od fromTurn: [{ turnNumber, territory }] rastuce.
async function listTerritoryHistory(stateId, fromTurn) {
  const rows = await all(
    'SELECT turn_number, territory FROM simulation_state_turn_stats WHERE state_id = ? AND turn_number >= ? ORDER BY turn_number ASC;',
    [stateId, fromTurn]
  );
  return rows.map((row) => ({ turnNumber: Number(row.turn_number), territory: Number(row.territory) || 0 }));
}

async function listCeasefireWarIds(simulationId, turnNumber) {
  const rows = await all(
    `SELECT DISTINCT war_id FROM simulation_war_peace_agreements WHERE simulation_id = ? AND agreement_type = 'ceasefire'
       AND signed_turn_number <= ? AND ceasefire_until_turn_number > ?;`,
    [simulationId, turnNumber, turnNumber]
  );
  return new Set(rows.map((row) => Number(row.war_id)));
}

async function listRegularStateIds(simulationId) {
  const rows = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;', [simulationId]);
  return new Set(rows.map((row) => Number(row.id)));
}

export { listActiveWarSides, listCeasefireWarIds, listMapUnits, listPeaceTerritoryReceivers, listRegularStateIds, listTerritoryHistory, loadLatestArmyPoints, loadOwnArmyPoints };
