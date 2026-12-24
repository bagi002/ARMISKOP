import { all, run } from '../config/database.js';
import { disburseResolutionImfLoans } from './simulationUnImfLoanApprovalRepository.js';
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
    throw new Error('UN rezolucija koja prestaje da važi nije pronađena.');
  }

  return resolutionRow;
}

// Izmeniti ili ukinuti se moze usvojena, vazeca rezolucija sa odredbama, bez drugog otvorenog
// predloga koji je menja ili ukida (REQ-SW-203); isplaceni MMF kredit ne zavisi od rezolucije (REQ-SW-257).
async function ensureResolutionCanBeSuperseded(simulationId, resolutionId, transitionResolutionId = null) {
  const resolutionRow = await findSupersedableResolution(simulationId, resolutionId);
  const label = `Rezolucija #${resolutionRow.resolution_number}`;

  if (resolutionRow.status !== 'adopted') {
    throw new Error(`${label}: izmijeniti ili ukinuti se može samo usvojena rezolucija.`);
  }
  if (Number(resolutionRow.is_revoked ?? 0) === 1) {
    throw new Error(`${label} je već prestala da važi.`);
  }
  if (resolutionRow.resolution_type === 'repeal') {
    throw new Error(`${label} je odluka o ukidanju bez odredbi i ne može se mijenjati.`);
  }

  const pending = await findPendingSupersession(simulationId, resolutionId, transitionResolutionId);
  if (pending) {
    throw new Error(`${label}: već postoji otvoreno glasanje o njenoj izmijeni ili ukidanju (#${pending.resolutionNumber}).`);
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
// (obaveza ulaska u rat, isplata MMF kredita) i mandat zamenjuje raniji mandat istog rata.
async function applyAdoptedResolutionEffect(simulationId, resolutionId, timelineRow) {
  const [resolutionRow] = await all(
    `
      SELECT id, status, war_mandate_side, peacekeeping_duration_turns
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (resolutionRow?.status !== 'adopted') {
    return;
  }

  for (const targetResolutionId of await listUnSupersessionTargetIds(simulationId, resolutionId)) {
    await ensureResolutionCanBeSuperseded(simulationId, targetResolutionId, resolutionId);
    await markTargetResolutionRevoked(simulationId, targetResolutionId, resolutionId, timelineRow);
    // Ukidanje mirovne misije vraca bataljone donorima (REQ-SW-554).
    try {
      const { returnContingentsForRevokedResolution } = await import('../services/un/unPeacekeepingService.js');
      await returnContingentsForRevokedResolution(simulationId, targetResolutionId);
    } catch (error) {
      console.error('Povratak mirovnih kontingenata nije uspio:', error);
    }
  }

  await applyUnWarEntryObligations(simulationId, resolutionId);
  await disburseResolutionImfLoans(simulationId, resolutionId, timelineRow);

  if (resolutionRow.war_mandate_side) {
    await revokeSupersededWarMandates(simulationId, resolutionId, timelineRow);
  }

  // Mandat ili mirovna misija zahtijevaju bar jednu UN vojsku (REQ-SW-558).
  if (resolutionRow.war_mandate_side || resolutionRow.peacekeeping_duration_turns != null) {
    try {
      const { ensureUnArmyExists } = await import('../services/un/unArmyGeneralService.js');
      await ensureUnArmyExists(simulationId);
    } catch (error) {
      console.error('Automatsko kreiranje UN vojske nije uspjelo:', error);
    }
  }
}

export { applyAdoptedResolutionEffect, ensureResolutionCanBeSuperseded };
