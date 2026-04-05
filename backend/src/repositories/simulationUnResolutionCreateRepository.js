import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import {
  ensureSimulationExists,
  findSimulationTimeline,
  listActiveUnMembershipRows,
  resolveMajorityThreshold,
  stringifyBlockedCategories
} from './simulationUnSharedRepository.js';

async function ensureActiveMember(simulationId, stateId, errorMessage) {
  const [membershipRow] = await all(
    `
      SELECT id
      FROM simulation_un_memberships
      WHERE simulation_id = ? AND state_id = ?;
    `,
    [simulationId, stateId]
  );

  if (!membershipRow) {
    throw new Error(errorMessage);
  }
}

async function createUnResolution(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureActiveMember(simulationId, payload.proposerStateId, 'Predlagac mora biti aktivna clanica UN.');

  if (payload.targetScope === 'state') {
    await ensureActiveMember(simulationId, payload.targetStateId, 'Ciljna clanica mora biti aktivna clanica UN.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
  const memberRows = await listActiveUnMembershipRows(simulationId);
  const majorityThreshold = resolveMajorityThreshold(memberRows.length);
  const [organizationRow] = await all(
    `
      SELECT next_resolution_number
      FROM simulation_un_organizations
      WHERE simulation_id = ?;
    `,
    [simulationId]
  );

  if (!organizationRow) {
    throw new Error('UN organizacija nije dostupna u ovoj simulaciji.');
  }

  await run('BEGIN TRANSACTION;');

  try {
    const insertResolutionResult = await run(
      `
        INSERT INTO simulation_un_resolutions (
          simulation_id,
          resolution_number,
          title,
          description,
          proposer_state_id,
          status,
          target_scope,
          target_state_id,
          base_market_purchase_ban,
          base_blocked_categories,
          base_un_tax_percent,
          condition_type,
          condition_category,
          condition_threshold,
          conditional_market_purchase_ban,
          conditional_blocked_categories,
          conditional_un_tax_percent,
          created_year,
          created_month
        )
        VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `,
      [
        simulationId,
        Number(organizationRow.next_resolution_number ?? 1000),
        payload.title,
        payload.description,
        payload.proposerStateId,
        payload.targetScope,
        payload.targetScope === 'state' ? payload.targetStateId : null,
        payload.baseRestrictions.marketPurchaseBan ? 1 : 0,
        stringifyBlockedCategories(payload.baseRestrictions.blockedCategories),
        payload.baseRestrictions.unTaxPercent,
        payload.condition.type,
        payload.condition.category,
        payload.condition.threshold,
        payload.conditionalRestrictions.marketPurchaseBan ? 1 : 0,
        stringifyBlockedCategories(payload.conditionalRestrictions.blockedCategories),
        payload.conditionalRestrictions.unTaxPercent,
        Number(timelineRow?.current_year ?? null),
        Number(timelineRow?.current_month ?? null)
      ]
    );

    const resolutionId = Number(insertResolutionResult.lastID);

    await run(
      `
        UPDATE simulation_un_organizations
        SET next_resolution_number = next_resolution_number + 1
        WHERE simulation_id = ?;
      `,
      [simulationId]
    );

    await run(
      `
        INSERT INTO simulation_un_resolution_votes (
          simulation_id,
          resolution_id,
          voter_state_id,
          vote
        )
        VALUES (?, ?, ?, 'yes');
      `,
      [simulationId, resolutionId, payload.proposerStateId]
    );

    if (majorityThreshold <= 1) {
      await run(
        `
          UPDATE simulation_un_resolutions
          SET status = 'adopted', decided_year = ?, decided_month = ?
          WHERE simulation_id = ? AND id = ?;
        `,
        [Number(timelineRow?.current_year ?? null), Number(timelineRow?.current_month ?? null), simulationId, resolutionId]
      );
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createUnResolution };
