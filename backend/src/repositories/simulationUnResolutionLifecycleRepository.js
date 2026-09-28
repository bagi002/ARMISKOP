import { all, run } from '../config/database.js';
import { revokeSupersededWarMandates } from './simulationUnWarMandateRepository.js';
import { applyUnWarEntryObligation } from './simulationUnWarEntryRepository.js';

async function findSupersedableResolution(simulationId, resolutionId) {
  const [resolutionRow] = await all(
    `
      SELECT
        res.id,
        res.resolution_number,
        res.title,
        res.status,
        res.resolution_type,
        res.is_revoked,
        res.war_mandate_side,
        EXISTS (
          SELECT 1
          FROM simulation_un_resolution_rules rule
          WHERE rule.simulation_id = res.simulation_id
            AND rule.resolution_id = res.id
        ) AS has_permanent_effects,
        EXISTS (
          SELECT 1 FROM simulation_un_resolution_measures measure WHERE measure.resolution_id = res.id
        ) AS has_measure
      FROM simulation_un_resolutions res
      WHERE res.simulation_id = ? AND res.id = ?;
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
    `
      SELECT id
      FROM simulation_un_imf_loans
      WHERE simulation_id = ? AND resolution_id = ? AND status = 'active'
      LIMIT 1;
    `,
    [simulationId, resolutionId]
  );

  if (activeLoanRow) {
    throw new Error('Rezolucija ne moze prestati da vazi dok je MMF kredit po njoj aktivan.');
  }
}

async function ensureNoOtherPendingTransition(simulationId, resolutionId, transitionResolutionId = null) {
  const [pendingTransitionRow] = await all(
    `
      SELECT id
      FROM simulation_un_resolutions
      WHERE simulation_id = ?
        AND status = 'pending'
        AND (repeals_resolution_id = ? OR replaces_resolution_id = ?)
        AND (? IS NULL OR id <> ?)
      LIMIT 1;
    `,
    [simulationId, resolutionId, resolutionId, transitionResolutionId, transitionResolutionId]
  );

  if (pendingTransitionRow) {
    throw new Error('Za ovu rezoluciju vec postoji otvoreno glasanje o zameni ili ukidanju.');
  }
}

async function ensureResolutionCanBeSuperseded(
  simulationId,
  resolutionId,
  transitionResolutionId = null,
  transitionType = 'repeal'
) {
  const resolutionRow = await findSupersedableResolution(simulationId, resolutionId);

  if (resolutionRow.status !== 'adopted') {
    throw new Error('Zameniti ili ukinuti se moze samo usvojena rezolucija.');
  }

  if (Number(resolutionRow.is_revoked ?? 0) === 1) {
    throw new Error('Ova rezolucija je vec prestala da vazi.');
  }

  if (resolutionRow.war_mandate_side || Number(resolutionRow.has_measure ?? 0) === 1) {
    if (transitionType !== 'repeal') {
      throw new Error('Mandat UN vojske ili mera sa parametrima moze se samo ukinuti, ne i zameniti trajnim merama.');
    }

    await ensureNoOtherPendingTransition(simulationId, resolutionId, transitionResolutionId);
    return resolutionRow;
  }

  if (resolutionRow.resolution_type !== 'policy' || Number(resolutionRow.has_permanent_effects ?? 0) !== 1) {
    throw new Error('Zameniti ili ukinuti se moze samo rezolucija sa trajnim merama koja je na snazi.');
  }

  await ensureNoActiveImfLoan(simulationId, resolutionId);
  await ensureNoOtherPendingTransition(simulationId, resolutionId, transitionResolutionId);

  return resolutionRow;
}

async function markTargetResolutionRevoked(simulationId, targetResolutionId, transitionResolutionId, timelineRow) {
  await run(
    `
      UPDATE simulation_un_resolutions
      SET
        is_revoked = 1,
        revoked_year = ?,
        revoked_month = ?,
        revoked_by_resolution_id = ?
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

async function applyAdoptedResolutionEffect(simulationId, resolutionId, timelineRow) {
  const [transitionResolutionRow] = await all(
    `
      SELECT id, status, resolution_type, repeals_resolution_id, replaces_resolution_id, war_mandate_side
      FROM simulation_un_resolutions
      WHERE simulation_id = ? AND id = ?;
    `,
    [simulationId, resolutionId]
  );

  if (transitionResolutionRow?.status !== 'adopted') {
    return;
  }

  if (transitionResolutionRow.war_mandate_side) {
    await revokeSupersededWarMandates(simulationId, resolutionId, timelineRow);
    return;
  }

  await applyUnWarEntryObligation(simulationId, resolutionId);

  const targetResolutionId = Number(
    transitionResolutionRow.resolution_type === 'repeal'
      ? transitionResolutionRow.repeals_resolution_id
      : transitionResolutionRow.replaces_resolution_id
  );

  if (!Number.isInteger(targetResolutionId) || targetResolutionId <= 0) {
    return;
  }

  await ensureResolutionCanBeSuperseded(
    simulationId,
    targetResolutionId,
    Number(transitionResolutionRow.id),
    transitionResolutionRow.resolution_type === 'repeal' ? 'repeal' : 'replacement'
  );
  await markTargetResolutionRevoked(
    simulationId,
    targetResolutionId,
    Number(transitionResolutionRow.id),
    timelineRow
  );
}

export { applyAdoptedResolutionEffect, ensureResolutionCanBeSuperseded };
