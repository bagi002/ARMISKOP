import { all, run } from '../config/database.js';

async function findUnResolution(simulationId, resolutionId) {
  const [resolutionRow] = await all(
    `
      SELECT id, resolution_number, title, status, is_revoked, target_scope, target_state_id
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (!resolutionRow) {
    throw new Error('UN rezolucija nije pronadjena.');
  }

  return resolutionRow;
}

function ensurePendingUnResolution(resolutionRow) {
  if (resolutionRow.status !== 'pending') {
    throw new Error('Glasanje za ovu UN rezoluciju je vec zavrseno.');
  }
}

async function finalizeUnResolution(simulationId, resolutionId, outcome, timelineRow) {
  await run(
    `
      UPDATE simulation_un_resolutions
      SET status = ?, decided_year = ?, decided_month = ?
      WHERE simulation_id = ? AND id = ?;
    `,
    [
      outcome === 'accepted' ? 'adopted' : 'rejected',
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      simulationId,
      resolutionId
    ]
  );
}

export { ensurePendingUnResolution, finalizeUnResolution, findUnResolution };
