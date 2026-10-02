import { all, run } from '../config/database.js';
import { findPendingSupersession, listUnSupersessionTargetIds } from './simulationUnSupersessionRepository.js';
import { revokeSupersededWarMandates } from './simulationUnWarMandateRepository.js';
import { applyUnWarEntryObligations } from './simulationUnWarEntryRepository.js';

async function findSupersedableResolution(simulationId, resolutionId) {
  const [resolutionRow] = await all(
    `
      SELECT id, resolution_number, title, status, resolution_type, is_revoked
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (!resolutionRow) {
    throw new Error('UN rezolucija koja prestaje da vazi nije pronadjena.');
  }

  return resolutionRow;
}

async function ensureNoActiveImfLoan(simulationId, resolutionId) {
  const [activeLoanRow] = await all(
    "SELECT id FROM simulation_un_imf_loans WHERE simulation_id = ? AND resolution_id = ? AND status = 'active' LIMIT 1;",
    [simulationId, resolutionId]
  );

  if (activeLoanRow) {
    throw new Error('Rezolucija ne moze prestati da vazi dok je MMF kredit po njoj aktivan.');
  }
}

// Izmeniti ili ukinuti se moze usvojena, vazeca rezolucija sa odredbama, bez aktivnog MMF kredita
// i bez drugog otvorenog predloga koji je menja ili ukida (REQ-SW-203).
async function ensureResolutionCanBeSuperseded(simulationId, resolutionId, transitionResolutionId = null) {
  const resolutionRow = await findSupersedableResolution(simulationId, resolutionId);
  const label = `Rezolucija #${resolutionRow.resolution_number}`;

  if (resolutionRow.status !== 'adopted') {
    throw new Error(`${label}: izmeniti ili ukinuti se moze samo usvojena rezolucija.`);
  }
  if (Number(resolutionRow.is_revoked ?? 0) === 1) {
    throw new Error(`${label} je vec prestala da vazi.`);
  }
  if (resolutionRow.resolution_type === 'repeal') {
    throw new Error(`${label} je odluka o ukidanju bez odredbi i ne moze se menjati.`);
  }

  await ensureNoActiveImfLoan(simulationId, resolutionId);
  const pending = await findPendingSupersession(simulationId, resolutionId, transitionResolutionId);
  if (pending) {
    throw new Error(`${label}: vec postoji otvoreno glasanje o njenoj izmeni ili ukidanju (#${pending.resolutionNumber}).`);
  }

  return resolutionRow;
}

async function markTargetResolutionRevoked(simulationId, targetResolutionId, transitionResolutionId, timelineRow) {
  await run(
    `
      UPDATE simulation_un_resolutions
      SET is_revoked = 1, revoked_year = ?, revoked_month = ?, revoked_by_resolution_id = ?
      WHERE simulation_id = ? AND id = ? AND is_revoked = 0;
    `,
    [
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      transitionResolutionId,
      simulationId,
      targetResolutionId
    ]
  );
}

// Usvajanje: prvo prestaju da vaze navedene rezolucije, zatim se izvrsavaju jednokratne odredbe
// (obaveza ulaska u rat) i mandat zamenjuje raniji mandat istog rata.
async function applyAdoptedResolutionEffect(simulationId, resolutionId, timelineRow) {
  const [resolutionRow] = await all(
    'SELECT id, status, war_mandate_side FROM simulation_un_resolutions WHERE simulation_id = ? AND id = ?;',
    [simulationId, resolutionId]
  );

  if (resolutionRow?.status !== 'adopted') {
    return;
  }

  for (const targetResolutionId of await listUnSupersessionTargetIds(simulationId, resolutionId)) {
    await ensureResolutionCanBeSuperseded(simulationId, targetResolutionId, resolutionId);
    await markTargetResolutionRevoked(simulationId, targetResolutionId, resolutionId, timelineRow);
  }

  await applyUnWarEntryObligations(simulationId, resolutionId);

  if (resolutionRow.war_mandate_side) {
    await revokeSupersededWarMandates(simulationId, resolutionId, timelineRow);
  }
}

export { applyAdoptedResolutionEffect, ensureResolutionCanBeSuperseded };
