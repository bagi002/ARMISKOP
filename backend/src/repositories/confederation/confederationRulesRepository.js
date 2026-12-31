import { all, run } from '../../config/database.js';
import { normalizeMemberRules } from '../../../../shared/confederation/memberRulesPolicy.js';
import { DEFAULT_UNIVERSITY_CONTROL } from '../../../../shared/confederation/universityControlPolicy.js';
import { DEFAULT_FOREIGN_AUTONOMY } from '../../../../shared/confederation/foreignAutonomyPolicy.js';
import { armySoldiersSql } from '../simulationArmySoldiersSql.js';

function parseWeaponLimits(text) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

// Pravila + kontinuum stava clanice (REQ-SW-611 / REQ-SW-669).

function mapRules(row) {
  const normalized = normalizeMemberRules({
    unAllowed: Number(row.un_allowed ?? 1) === 1,
    armyAllowed: Number(row.army_allowed ?? 1) === 1,
    armyLimit: row.army_limit === null || row.army_limit === undefined ? null : Number(row.army_limit),
    weaponLimits: parseWeaponLimits(row.weapon_limits),
    universityControl: row.university_control,
    foreignAutonomy: row.foreign_autonomy,
    powerBias: row.power_bias,
    independenceDesire: row.independence_desire,
    powerFocus: row.power_focus,
    independence: row.independence_stance
  });
  return normalized.rules ?? {
    unAllowed: true,
    armyAllowed: true,
    armyLimit: null,
    weaponLimits: null,
    universityControl: DEFAULT_UNIVERSITY_CONTROL,
    foreignAutonomy: DEFAULT_FOREIGN_AUTONOMY,
    powerBias: 0,
    independenceDesire: 40,
    powerFocus: 'republic',
    independence: 'open'
  };
}

async function findMemberRules(simulationId, stateId) {
  const [row] = await all(
    `SELECT scm.confederation_state_id, scm.contribution_percent, scm.un_allowed, scm.army_allowed, scm.army_limit, scm.weapon_limits, scm.university_control, scm.foreign_autonomy,
            scm.power_focus, scm.independence_stance, scm.power_bias, scm.independence_desire, scm.stance_locked, scm.concession_balance,
            conf.name AS confederation_name,
            (SELECT COUNT(*) FROM simulation_un_memberships m
              WHERE m.simulation_id = scm.simulation_id AND m.state_id = scm.member_state_id) AS un_member
       FROM simulation_confederation_members scm
       INNER JOIN simulation_states conf ON conf.id = scm.confederation_state_id
      WHERE scm.simulation_id = ? AND scm.member_state_id = ?;`,
    [simulationId, stateId]
  );
  if (!row) return null;
  return {
    confederationStateId: Number(row.confederation_state_id),
    confederationName: row.confederation_name,
    contributionPercent: Number(row.contribution_percent),
    isUnMember: Number(row.un_member) > 0,
    ...mapRules(row),
    concessionBalance: Number(row.concession_balance ?? 0),
    stanceLocked: Number(row.stance_locked ?? 0) === 1
  };
}

async function countStateArmies(simulationId, stateId) {
  const [row] = await all('SELECT COUNT(*) AS total FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0;', [simulationId, stateId]);
  return Number(row?.total ?? 0);
}

async function countStateSoldiers(simulationId, stateId) {
  const [row] = await all(
    `SELECT COALESCE(SUM((${armySoldiersSql('a.id')})), 0) AS total
       FROM simulation_armies a
      WHERE a.simulation_id = ? AND a.state_id = ?;`,
    [simulationId, stateId]
  );
  return Number(row?.total ?? 0);
}

async function listConfederationRules(simulationId, confederationStateId) {
  const rows = await all(
    `SELECT scm.member_state_id, s.name, scm.contribution_percent, scm.un_allowed, scm.army_allowed, scm.army_limit, scm.weapon_limits, scm.university_control, scm.foreign_autonomy,
            scm.power_focus, scm.independence_stance, scm.power_bias, scm.independence_desire, scm.concession_balance,
            (SELECT COUNT(*) FROM simulation_armies a WHERE a.simulation_id = scm.simulation_id AND a.state_id = scm.member_state_id AND a.is_allied_deployment = 0) AS army_count,
            (SELECT COALESCE(SUM((${armySoldiersSql('a.id')})), 0) FROM simulation_armies a
              WHERE a.simulation_id = scm.simulation_id AND a.state_id = scm.member_state_id) AS soldier_count,
            (SELECT COUNT(*) FROM simulation_un_memberships m WHERE m.simulation_id = scm.simulation_id AND m.state_id = scm.member_state_id) AS un_member
       FROM simulation_confederation_members scm
       INNER JOIN simulation_states s ON s.id = scm.member_state_id
      WHERE scm.simulation_id = ? AND scm.confederation_state_id = ?
      ORDER BY s.name ASC;`,
    [simulationId, confederationStateId]
  );
  return rows.map((row) => ({
    stateId: Number(row.member_state_id),
    name: row.name,
    contributionPercent: Number(row.contribution_percent),
    armyCount: Number(row.army_count),
    soldierCount: Number(row.soldier_count),
    isUnMember: Number(row.un_member) > 0,
    concessionBalance: Number(row.concession_balance ?? 0),
    ...mapRules(row)
  }));
}

async function saveMemberRules(simulationId, confederationStateId, memberStateId, rules) {
  const normalized = normalizeMemberRules(rules);
  if (normalized.error) throw new Error(normalized.error);
  const value = normalized.rules;
  // weaponLimits izostavljen = limiti po tipu ostaju kakvi jesu (REQ-SW-754).
  const weaponLimits = value.weaponLimits ? JSON.stringify(value.weaponLimits) : null;
  await run(
    `UPDATE simulation_confederation_members
        SET un_allowed = ?, army_allowed = ?, army_limit = ?,
            weapon_limits = CASE WHEN ? THEN ? ELSE weapon_limits END,
            university_control = COALESCE(?, university_control),
            foreign_autonomy = COALESCE(?, foreign_autonomy),
            power_focus = ?, independence_stance = ?,
            power_bias = ?, independence_desire = ?
      WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id = ?;`,
    [
      value.unAllowed ? 1 : 0,
      value.armyAllowed ? 1 : 0,
      value.armyLimit,
      value.weaponLimits === undefined ? 0 : 1,
      weaponLimits,
      value.universityControl ?? null,
      value.foreignAutonomy ?? null,
      value.powerFocus,
      value.independence,
      value.powerBias,
      value.independenceDesire,
      simulationId,
      confederationStateId,
      memberStateId
    ]
  );
}

async function saveConcessionBalance(simulationId, memberStateId, balance) {
  await run(
    'UPDATE simulation_confederation_members SET concession_balance = ? WHERE simulation_id = ? AND member_state_id = ?;',
    [balance, simulationId, memberStateId]
  );
}

async function saveMemberStanceLock(simulationId, memberStateId, locked) {
  await run(
    'UPDATE simulation_confederation_members SET stance_locked = ? WHERE simulation_id = ? AND member_state_id = ?;',
    [locked ? 1 : 0, simulationId, memberStateId]
  );
}

async function saveMemberStance(simulationId, memberStateId, stance) {
  const normalized = normalizeMemberRules({
    unAllowed: true,
    armyAllowed: true,
    armyLimit: null,
    ...stance
  });
  if (normalized.error) throw new Error(normalized.error);
  const value = normalized.rules;
  const result = await run(
    `UPDATE simulation_confederation_members
        SET power_focus = ?, independence_stance = ?, power_bias = ?, independence_desire = ?
      WHERE simulation_id = ? AND member_state_id = ?;`,
    [
      value.powerFocus,
      value.independence,
      value.powerBias,
      value.independenceDesire,
      simulationId,
      memberStateId
    ]
  );
  return Number(result?.changes ?? 0) > 0;
}

export {
  countStateArmies,
  countStateSoldiers,
  findMemberRules,
  listConfederationRules,
  parseWeaponLimits,
  saveConcessionBalance,
  saveMemberRules,
  saveMemberStance,
  saveMemberStanceLock
};
