import { all, run } from '../config/database.js';

// Veze rezolucije ka ranijim rezolucijama koje menja ili ukida (REQ-SW-203).
async function insertUnSupersessions(simulationId, resolutionId, targetResolutionIds) {
  for (const targetResolutionId of targetResolutionIds) {
    await run(
      'INSERT INTO simulation_un_resolution_supersessions (simulation_id, resolution_id, target_resolution_id) VALUES (?, ?, ?);',
      [simulationId, resolutionId, targetResolutionId]
    );
  }
}

async function listUnSupersessionTargetIds(simulationId, resolutionId) {
  const rows = await all(
    'SELECT target_resolution_id FROM simulation_un_resolution_supersessions WHERE simulation_id = ? AND resolution_id = ? ORDER BY id ASC;',
    [simulationId, resolutionId]
  );
  return rows.map((row) => Number(row.target_resolution_id));
}

// Otvoren predlog (osim zadatog) koji vec menja ili ukida ciljnu rezoluciju.
async function findPendingSupersession(simulationId, targetResolutionId, excludedResolutionId = null) {
  const [row] = await all(
    `
      SELECT res.id, res.resolution_number
      FROM simulation_un_resolution_supersessions link
      INNER JOIN simulation_un_resolutions res ON res.id = link.resolution_id
      WHERE link.simulation_id = ? AND link.target_resolution_id = ? AND res.status = 'pending'
        AND (? IS NULL OR res.id <> ?)
      LIMIT 1;
    `,
    [simulationId, targetResolutionId, excludedResolutionId, excludedResolutionId]
  );
  return row ? { id: Number(row.id), resolutionNumber: Number(row.resolution_number) } : null;
}

async function mapUnSupersessionsByResolutionId(simulationId) {
  const rows = await all(
    `
      SELECT link.resolution_id, target.id, target.resolution_number, target.title
      FROM simulation_un_resolution_supersessions link
      INNER JOIN simulation_un_resolutions target ON target.id = link.target_resolution_id
      WHERE link.simulation_id = ?
      ORDER BY link.id ASC;
    `,
    [simulationId]
  );
  const byResolutionId = new Map();
  for (const row of rows) {
    const key = Number(row.resolution_id);
    if (!byResolutionId.has(key)) byResolutionId.set(key, []);
    byResolutionId.get(key).push({ resolutionId: Number(row.id), resolutionNumber: Number(row.resolution_number), title: row.title });
  }
  return byResolutionId;
}

export { findPendingSupersession, insertUnSupersessions, listUnSupersessionTargetIds, mapUnSupersessionsByResolutionId };
