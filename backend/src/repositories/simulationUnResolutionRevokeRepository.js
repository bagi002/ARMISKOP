import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { findUnResolution } from './simulationUnResolutionDecisionRepository.js';
import { ensureSimulationExists, findSimulationTimeline } from './simulationUnSharedRepository.js';

async function ensureResolutionCanBeRevoked(simulationId, resolutionRow) {
  if (resolutionRow.status !== 'adopted') {
    throw new Error('Van snage se moze staviti samo usvojena rezolucija.');
  }

  if (Number(resolutionRow.is_revoked ?? 0) === 1) {
    throw new Error('Ova rezolucija je vec stavljena van snage.');
  }

  const [activeLoanRow] = await all(
    `
      SELECT id
      FROM simulation_un_imf_loans
      WHERE simulation_id = ? AND resolution_id = ? AND status = 'active'
      LIMIT 1;
    `,
    [simulationId, Number(resolutionRow.id)]
  );

  if (activeLoanRow) {
    throw new Error('Rezolucija se ne moze staviti van snage dok je MMF kredit po njoj aktivan.');
  }
}

async function revokeUnResolution(simulationId, resolutionId) {
  await ensureSimulationExists(simulationId);
  const resolutionRow = await findUnResolution(simulationId, resolutionId);
  await ensureResolutionCanBeRevoked(simulationId, resolutionRow);

  const timelineRow = await findSimulationTimeline(simulationId);

  await run(
    `
      UPDATE simulation_un_resolutions
      SET is_revoked = 1, revoked_year = ?, revoked_month = ?
      WHERE simulation_id = ? AND id = ?;
    `,
    [
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      simulationId,
      resolutionId
    ]
  );

  return findSimulationById(simulationId);
}

export { revokeUnResolution };
