import { all } from '../config/database.js';

async function findGroupSubtreeLock(groupId) {
  const [lockRow] = await all(
    `
      WITH RECURSIVE subtree(id) AS (
        SELECT id FROM simulation_army_groups WHERE id = ?
        UNION ALL
        SELECT g.id FROM simulation_army_groups g INNER JOIN subtree s ON g.parent_group_id = s.id
      )
      SELECT e.group_id, e.group_name_snapshot, b.id AS battle_id, b.name AS battle_name
      FROM simulation_battle_engagements e
      INNER JOIN simulation_battles b ON b.id = e.battle_id
      WHERE e.status = 'active' AND e.group_id IN (SELECT id FROM subtree)
      LIMIT 1;
    `,
    [groupId]
  );

  return lockRow ?? null;
}

async function findArmyLock(armyId) {
  const [lockRow] = await all(
    `
      SELECT e.group_id, e.group_name_snapshot, b.id AS battle_id, b.name AS battle_name
      FROM simulation_battle_engagements e
      INNER JOIN simulation_battles b ON b.id = e.battle_id
      WHERE e.status = 'active' AND e.army_id = ?
      LIMIT 1;
    `,
    [armyId]
  );

  return lockRow ?? null;
}

async function findStackLock(stackId) {
  const [lockRow] = await all(
    `
      SELECT e.group_id, e.group_name_snapshot, b.id AS battle_id, b.name AS battle_name
      FROM simulation_army_weapon_stacks s
      INNER JOIN simulation_battle_engagements e ON e.group_id = s.group_id
      INNER JOIN simulation_battles b ON b.id = e.battle_id
      WHERE e.status = 'active' AND s.id = ?
      LIMIT 1;
    `,
    [stackId]
  );

  return lockRow ?? null;
}

async function findStateWarLock(stateId) {
  const [lockRow] = await all(
    `
      SELECT w.id AS war_id, w.name AS war_name
      FROM simulation_war_participants p
      INNER JOIN simulation_wars w ON w.id = p.war_id
      WHERE p.state_id = ? AND p.status = 'active' AND w.status = 'active'
      LIMIT 1;
    `,
    [stateId]
  );

  return lockRow ?? null;
}

function throwEngagementLock(lockRow) {
  throw new Error(
    `Jedinica "${lockRow.group_name_snapshot}" je angazovana u aktivnoj bitci "${lockRow.battle_name}" i ne moze se menjati do zavrsetka bitke.`
  );
}

async function ensureGroupNotEngaged(groupId) {
  if (!groupId) {
    return;
  }

  const lockRow = await findGroupSubtreeLock(groupId);

  if (lockRow) {
    throwEngagementLock(lockRow);
  }
}

async function ensureArmyNotEngaged(armyId) {
  if (!armyId) {
    return;
  }

  const lockRow = await findArmyLock(armyId);

  if (lockRow) {
    throwEngagementLock(lockRow);
  }
}

async function ensureStackNotEngaged(stackId) {
  if (!stackId) {
    return;
  }

  const lockRow = await findStackLock(stackId);

  if (lockRow) {
    throwEngagementLock(lockRow);
  }
}

async function ensureStateNotAtWar(stateId, actionLabel) {
  const lockRow = await findStateWarLock(stateId);

  if (lockRow) {
    throw new Error(`${actionLabel} nije moguce dok drzava aktivno ucestvuje u ratu "${lockRow.war_name}".`);
  }
}

export { ensureArmyNotEngaged, ensureGroupNotEngaged, ensureStackNotEngaged, ensureStateNotAtWar };
