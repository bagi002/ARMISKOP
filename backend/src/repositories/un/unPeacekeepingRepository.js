import { all, run } from '../../config/database.js';

function mapContingent(row) {
  return {
    id: Number(row.id),
    resolutionId: Number(row.resolution_id),
    resolutionNumber: row.resolution_number == null ? null : Number(row.resolution_number),
    contributorStateId: Number(row.contributor_state_id),
    contributorStateName: row.contributor_state_name ?? null,
    sourceArmyId: Number(row.source_army_id),
    sourceArmyName: row.source_army_name ?? null,
    groupId: Number(row.group_id),
    groupName: row.group_name ?? null,
    unArmyId: Number(row.un_army_id),
    unArmyName: row.un_army_name ?? null,
    startTurn: Number(row.start_turn),
    returnTurn: Number(row.return_turn),
    status: row.status
  };
}

async function listActivePeacekeepingAuthorizations(simulationId, resolutionId = null) {
  const rows = await all(
    `
      SELECT r.id, r.resolution_number, r.peacekeeping_duration_turns, r.peacekeeping_war_id, w.name AS war_name
      FROM simulation_un_resolutions r
      LEFT JOIN simulation_wars w ON w.id = r.peacekeeping_war_id AND w.simulation_id = r.simulation_id
      WHERE r.simulation_id = ?
        AND (? IS NULL OR r.id = ?)
        AND r.status = 'adopted'
        AND COALESCE(r.is_revoked, 0) = 0
        AND r.peacekeeping_duration_turns IS NOT NULL
        AND (r.peacekeeping_war_id IS NULL OR w.status = 'active')
      ORDER BY r.decided_year DESC, r.decided_month DESC, r.id DESC;
    `,
    [simulationId, resolutionId, resolutionId]
  );
  return rows.map((row) => ({
    resolutionId: Number(row.id),
    resolutionNumber: Number(row.resolution_number),
    durationTurns: Number(row.peacekeeping_duration_turns),
    warId: row.peacekeeping_war_id ?? null,
    warName: row.war_name ?? null
  }));
}

async function findActivePeacekeepingAuthorization(simulationId, resolutionId = null) {
  const [authorization] = await listActivePeacekeepingAuthorizations(simulationId, resolutionId);
  return authorization ?? null;
}

async function ensurePeacekeepingWarAvailable(simulationId, warId) {
  const [war] = await all(
    'SELECT status FROM simulation_wars WHERE simulation_id = ? AND id = ?;', [simulationId, warId]
  );
  if (war?.status !== 'active') throw new Error('Mirovna misija može se predložiti za aktivan rat u ovoj simulaciji.');
  const [existing] = await all(
    `SELECT 1 FROM simulation_un_resolutions WHERE simulation_id = ? AND peacekeeping_war_id = ?
      AND (status = 'pending' OR (status = 'adopted' AND is_revoked = 0)) LIMIT 1;`,
    [simulationId, warId]
  );
  if (existing) throw new Error('Za ovaj rat već postoji otvorena ili važeća mirovna misija.');
}

async function insertPeacekeepingContingent(simulationId, record) {
  const result = await run(
    `
      INSERT INTO simulation_un_peacekeeping_contingents (
        simulation_id, resolution_id, contributor_state_id, source_army_id,
        group_id, un_army_id, start_turn, return_turn, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active');
    `,
    [
      simulationId,
      record.resolutionId,
      record.contributorStateId,
      record.sourceArmyId,
      record.groupId,
      record.unArmyId,
      record.startTurn,
      record.returnTurn
    ]
  );
  return Number(result.lastID);
}

async function listActivePeacekeepingContingents(simulationId) {
  const rows = await all(
    `
      SELECT c.*, res.resolution_number,
        st.name AS contributor_state_name,
        src.name AS source_army_name,
        g.name AS group_name,
        un.name AS un_army_name
      FROM simulation_un_peacekeeping_contingents c
      JOIN simulation_un_resolutions res ON res.id = c.resolution_id
      JOIN simulation_states st ON st.id = c.contributor_state_id
      JOIN simulation_armies src ON src.id = c.source_army_id
      JOIN simulation_armies un ON un.id = c.un_army_id
      LEFT JOIN simulation_army_groups g ON g.id = c.group_id
      WHERE c.simulation_id = ? AND c.status = 'active'
      ORDER BY c.return_turn ASC, c.id ASC;
    `,
    [simulationId]
  );
  return rows.map(mapContingent);
}

async function listExpiredActiveContingents(simulationId, turnNumber) {
  const rows = await all(
    `
      SELECT c.*, res.resolution_number,
        st.name AS contributor_state_name,
        src.name AS source_army_name,
        g.name AS group_name,
        un.name AS un_army_name
      FROM simulation_un_peacekeeping_contingents c
      JOIN simulation_un_resolutions res ON res.id = c.resolution_id
      JOIN simulation_states st ON st.id = c.contributor_state_id
      JOIN simulation_armies src ON src.id = c.source_army_id
      JOIN simulation_armies un ON un.id = c.un_army_id
      LEFT JOIN simulation_army_groups g ON g.id = c.group_id
      WHERE c.simulation_id = ? AND c.status = 'active' AND c.return_turn <= ?
      ORDER BY c.id ASC;
    `,
    [simulationId, turnNumber]
  );
  return rows.map(mapContingent);
}

async function listActiveContingentsForResolution(simulationId, resolutionId) {
  const rows = await all(
    `
      SELECT c.*, res.resolution_number,
        st.name AS contributor_state_name,
        src.name AS source_army_name,
        g.name AS group_name,
        un.name AS un_army_name
      FROM simulation_un_peacekeeping_contingents c
      JOIN simulation_un_resolutions res ON res.id = c.resolution_id
      JOIN simulation_states st ON st.id = c.contributor_state_id
      JOIN simulation_armies src ON src.id = c.source_army_id
      JOIN simulation_armies un ON un.id = c.un_army_id
      LEFT JOIN simulation_army_groups g ON g.id = c.group_id
      WHERE c.simulation_id = ? AND c.resolution_id = ? AND c.status = 'active'
      ORDER BY c.id ASC;
    `,
    [simulationId, resolutionId]
  );
  return rows.map(mapContingent);
}

async function markContingentStatus(simulationId, contingentId, status) {
  await run(
    `
      UPDATE simulation_un_peacekeeping_contingents
      SET status = ?
      WHERE simulation_id = ? AND id = ? AND status = 'active';
    `,
    [status, simulationId, contingentId]
  );
}

async function findActiveContingentByGroup(simulationId, groupId) {
  const [row] = await all(
    `
      SELECT id FROM simulation_un_peacekeeping_contingents
      WHERE simulation_id = ? AND group_id = ? AND status = 'active'
      LIMIT 1;
    `,
    [simulationId, groupId]
  );
  return row ? Number(row.id) : null;
}

async function readPeacekeepingSnapshot(simulationId) {
  const authorizations = await listActivePeacekeepingAuthorizations(simulationId);
  const contingents = await listActivePeacekeepingContingents(simulationId);
  return { authorization: authorizations[0] ?? null, authorizations, contingents };
}

export {
  ensurePeacekeepingWarAvailable,
  findActiveContingentByGroup,
  findActivePeacekeepingAuthorization,
  insertPeacekeepingContingent,
  listActiveContingentsForResolution,
  listActivePeacekeepingContingents,
  listExpiredActiveContingents,
  markContingentStatus,
  readPeacekeepingSnapshot
};
