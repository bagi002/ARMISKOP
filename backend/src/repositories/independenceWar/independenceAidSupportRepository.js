import { all } from '../../config/database.js';
import { weaponPointsSql } from '../../../../shared/weapons/weaponPoints.js';
import { resolveUnitBranch } from '../../../../shared/weapons/armyBranchPolicy.js';

// Citanja za pomoc u ratovima za nezavisnost (REQ-SW-907).

// Drzave koje su aktivni ucesnici bilo kog rata (ne salju pomoc dok same ratuju).
async function listStatesAtWar(simulationId) {
  const rows = await all(
    `SELECT DISTINCT p.state_id FROM simulation_war_participants p INNER JOIN simulation_wars w ON w.id = p.war_id
     WHERE w.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL;`,
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.state_id)));
}

// Drzave sa ukljucenom opcijom foreign.consent odlucuju same kao i AI drzave.
async function listConsentStateIds(simulationId) {
  const rows = await all(
    "SELECT state_id FROM simulation_mandates WHERE simulation_id = ? AND post = 'foreign' AND option_key = 'foreign.consent' AND enabled = 1;",
    [simulationId]
  );
  return rows.map((row) => Number(row.state_id));
}

async function listRegularStateIds(simulationId) {
  const rows = await all(
    'SELECT id FROM simulation_states WHERE simulation_id = ? AND COALESCE(is_un_entity, 0) = 0 AND absorbed_into_state_id IS NULL;',
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.id)));
}

// Donacija ide iz Rezerve: najslabije naoruzanje prvo, samo ono koje nije u prelazu.
async function listReserveStacks(simulationId, stateId, limit) {
  return all(
    `SELECT s.* FROM simulation_army_weapon_stacks s
     INNER JOIN simulation_army_groups g ON g.id = s.group_id AND g.is_default = 1
     INNER JOIN simulation_armies a ON a.id = s.army_id
     WHERE s.simulation_id = ? AND a.state_id = ? AND s.transit_kind IS NULL AND s.quantity > 0
     ORDER BY ${weaponPointsSql('s.')} ASC, s.id ASC LIMIT ?;`,
    [simulationId, stateId, limit]
  );
}

// Prva vojska primaoca i njena Rezerva (cilj donacije i dobrovoljaca).
async function findRecipientArmy(simulationId, stateId) {
  const [row] = await all(
    `SELECT a.id AS army_id, g.id AS reserve_group_id FROM simulation_armies a
     INNER JOIN simulation_army_groups g ON g.army_id = a.id AND g.is_default = 1
     WHERE a.simulation_id = ? AND a.state_id = ? AND a.is_allied_deployment = 0 ORDER BY a.id, g.id LIMIT 1;`,
    [simulationId, stateId]
  );
  return row ? { armyId: Number(row.army_id), reserveGroupId: Number(row.reserve_group_id) } : null;
}

// Kopneni bataljoni posiljaoca koji mogu kao dobrovoljci: popunjeni, van bitke, van formiranja, nisu gerila.
// Avijacija, helikopteri i PVO (RV i PVO) nisu dobrovoljci i ne ulaze u prag broja bataljona (Issue #409).
async function listVolunteerCandidates(simulationId, stateId) {
  const rows = await all(
    `SELECT g.id, g.army_id, g.name, g.personnel, g.unit_type FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND a.state_id = ? AND a.is_allied_deployment = 0 AND g.group_type = 'unit' AND g.is_default = 0
       AND g.personnel > 0 AND COALESCE(g.is_guerrilla, 0) = 0
       AND g.formation_status IS NULL
       AND NOT EXISTS (SELECT 1 FROM simulation_battle_engagements e WHERE e.group_id = g.id AND e.status = 'active')
     ORDER BY g.personnel ASC, g.id ASC;`,
    [simulationId, stateId]
  );
  return rows.filter((row) => resolveUnitBranch(row.unit_type) === 'ground');
}

async function hasSentVolunteers(simulationId, warId, stateId) {
  const [row] = await all(
    'SELECT id FROM simulation_relation_events WHERE simulation_id = ? AND ref_key = ? LIMIT 1;',
    [simulationId, `independence_volunteers:${warId}:${stateId}`]
  );
  return Boolean(row);
}

export {
  findRecipientArmy,
  hasSentVolunteers,
  listConsentStateIds,
  listRegularStateIds,
  listReserveStacks,
  listStatesAtWar,
  listVolunteerCandidates
};
