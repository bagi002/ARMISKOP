import { all, run } from '../../config/database.js';
import { parseStoredSchedule } from '../../../../shared/confederation/memberStanceSchedulePolicy.js';
import { parseWeaponLimits } from './confederationRulesRepository.js';
import { loadMemberStrengths } from './memberStrengthRepository.js';

// Raspored stava clanice (REQ-SW-670); snaga clanice (REQ-SW-671/685) je u memberStrengthRepository.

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
            m.contribution_percent, m.un_allowed, m.army_allowed, m.army_limit, m.weapon_limits, m.university_control, m.foreign_autonomy, m.concession_balance,
            EXISTS (SELECT 1 FROM simulation_un_memberships u WHERE u.simulation_id = m.simulation_id AND u.state_id = m.member_state_id) AS is_un_member,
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
    stanceLocked: Number(row.stance_locked ?? 0) === 1,
    // Ogranicenja KF prema clanici (REQ-SW-722): prikaz za svaku clanicu.
    rights: {
      contributionPercent: Number(row.contribution_percent ?? 0),
      unAllowed: Number(row.un_allowed ?? 0) === 1,
      armyAllowed: Number(row.army_allowed ?? 0) === 1,
      armyLimit: row.army_limit === null || row.army_limit === undefined ? null : Number(row.army_limit),
      weaponLimits: parseWeaponLimits(row.weapon_limits),
      universityControl: row.university_control,
      foreignAutonomy: row.foreign_autonomy,
      concessionBalance: Number(row.concession_balance ?? 0),
      isUnMember: Number(row.is_un_member ?? 0) === 1
    }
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

export {
  listMemberStanceRows,
  listMembersWithConfederationMandate,
  loadMemberStrengths,
  saveMemberStanceSchedule
};
