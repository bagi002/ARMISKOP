import { all, run } from '../../config/database.js';
import { parseStoredSchedule } from '../../../../shared/confederation/memberStanceSchedulePolicy.js';
import { computeMemberStrength } from '../../../../shared/confederation/memberLeveragePolicy.js';
import { armySoldiersSql } from '../simulationArmySoldiersSql.js';

// Raspored stava clanice (REQ-SW-670) i snaga clanice za odluke KF (REQ-SW-671).

async function saveMemberStanceSchedule(simulationId, memberStateId, schedule) {
  const text = Array.isArray(schedule) && schedule.length ? JSON.stringify(schedule) : null;
  await run(
    'UPDATE simulation_confederation_members SET stance_schedule = ? WHERE simulation_id = ? AND member_state_id = ?;',
    [text, simulationId, memberStateId]
  );
}

// Sve aktivne clanice sa stavom, rasporedom i vlasnikom (player_id) clanice i KF.
async function listMemberStanceRows(simulationId) {
  const rows = await all(
    `SELECT m.member_state_id, m.confederation_state_id, m.power_bias, m.independence_desire, m.stance_schedule, m.stance_locked,
            mem.name AS member_name, mem.player_id AS member_player_id,
            kf.name AS confederation_name, kf.player_id AS confederation_player_id
       FROM simulation_confederation_members m
       INNER JOIN simulation_states mem ON mem.id = m.member_state_id
       INNER JOIN simulation_states kf ON kf.id = m.confederation_state_id
      WHERE m.simulation_id = ?
        AND mem.absorbed_into_state_id IS NULL
        AND kf.absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  return rows.map((row) => ({
    memberId: Number(row.member_state_id),
    confederationId: Number(row.confederation_state_id),
    memberName: row.member_name,
    confederationName: row.confederation_name,
    memberHasPlayer: row.member_player_id !== null && row.member_player_id !== undefined,
    confederationHasPlayer: row.confederation_player_id !== null && row.confederation_player_id !== undefined,
    powerBias: Number(row.power_bias ?? 0),
    independenceDesire: Number(row.independence_desire ?? 40),
    schedule: parseStoredSchedule(row.stance_schedule),
    stanceLocked: Number(row.stance_locked ?? 0) === 1
  }));
}

// Clanice sa ukljucenim AI ministrom za konfederaciju (GM mod: AI vodi clanicu preko mandata).
async function listMembersWithConfederationMandate(simulationId) {
  const rows = await all(
    `SELECT state_id FROM simulation_mandates
      WHERE simulation_id = ? AND post = 'foreign' AND option_key = 'foreign.confederation' AND enabled = 1;`,
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.state_id)));
}

async function sumStatePopulation(simulationId, stateIds) {
  if (!stateIds.length) return new Map();
  const rows = await all(
    `SELECT state_id, COALESCE(SUM(population), 0) AS total FROM simulation_cities
      WHERE simulation_id = ? AND state_id IN (${stateIds.map(() => '?').join(',')})
      GROUP BY state_id;`,
    [simulationId, ...stateIds]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.total)]));
}

async function sumStateSoldiers(simulationId, stateIds) {
  if (!stateIds.length) return new Map();
  const rows = await all(
    `SELECT a.state_id, COALESCE(SUM((${armySoldiersSql('a.id')})), 0) AS total FROM simulation_armies a
      WHERE a.simulation_id = ? AND a.state_id IN (${stateIds.map(() => '?').join(',')})
      GROUP BY a.state_id;`,
    [simulationId, ...stateIds]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.total)]));
}

// Map memberId -> snaga 0..100 (samo prema ostalim clanicama KF, ne prema vojsci KF entiteta).
async function loadMemberStrengths(simulationId, confederationStateId) {
  const members = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ?;',
    [simulationId, confederationStateId]
  );
  const ids = members.map((row) => Number(row.member_state_id));
  const population = await sumStatePopulation(simulationId, ids);
  const soldiers = await sumStateSoldiers(simulationId, ids);
  const totalPopulation = ids.reduce((sum, id) => sum + (population.get(id) ?? 0), 0);
  const membersSoldiers = ids.reduce((sum, id) => sum + (soldiers.get(id) ?? 0), 0);
  const context = {
    totalPopulation,
    memberCount: ids.length,
    membersSoldiers
  };
  return new Map(ids.map((id) => [id, computeMemberStrength({
    population: population.get(id) ?? 0,
    soldiers: soldiers.get(id) ?? 0
  }, context)]));
}

export {
  listMemberStanceRows,
  listMembersWithConfederationMandate,
  loadMemberStrengths,
  saveMemberStanceSchedule
};
