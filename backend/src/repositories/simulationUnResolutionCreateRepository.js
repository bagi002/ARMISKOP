import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { finalizeUnResolution } from './simulationUnResolutionDecisionRepository.js';
import { ensureResolutionCanBeSuperseded } from './simulationUnResolutionLifecycleRepository.js';
import { insertUnResolutionRules } from './simulationUnResolutionRuleRepository.js';
import { ensureWarMandateCanBeProposed } from './simulationUnWarMandateRepository.js';
import { ensureUnMeasureCanBeProposed, insertUnResolutionMeasure } from './simulationUnMeasureRepository.js';
import {
  ensureActiveUnMember,
  ensureSimulationExists,
  findSimulationTimeline
} from './simulationUnSharedRepository.js';
import {
  readUnVoteTally,
  resolutionVoteTarget,
  resolveAutomaticVoteOutcome
} from './simulationUnVoteTallyRepository.js';

async function insertResolutionRecord(simulationId, payload, resolutionNumber, timelineRow) {
  const insertResolutionResult = await run(
    `
      INSERT INTO simulation_un_resolutions (
        simulation_id,
        resolution_number,
        title,
        description,
        proposer_state_id,
        status,
        resolution_type,
        repeals_resolution_id,
        replaces_resolution_id,
        target_scope,
        target_state_id,
        created_year,
        created_month,
        rules_version,
        war_mandate_war_id,
        war_mandate_side
      )
      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?);
    `,
    [
      simulationId,
      resolutionNumber,
      payload.title,
      payload.description,
      payload.proposerStateId,
      payload.storageResolutionType,
      payload.repealsResolutionId,
      payload.replacesResolutionId,
      payload.targetScope,
      payload.targetScope === 'state' ? payload.targetStateId : null,
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      payload.warMandateWarId ?? null,
      payload.warMandateSide ?? null
    ]
  );

  return Number(insertResolutionResult.lastID);
}

async function createUnResolution(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureActiveUnMember(simulationId, payload.proposerStateId, 'Predlagac mora biti aktivna clanica UN.');

  if (payload.targetScope === 'state') {
    await ensureActiveUnMember(simulationId, payload.targetStateId, 'Ciljna clanica mora biti aktivna clanica UN.');
  }

  const timelineRow = await findSimulationTimeline(simulationId);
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
    const supersededResolutionId = payload.repealsResolutionId ?? payload.replacesResolutionId;

    if (supersededResolutionId) {
      await ensureResolutionCanBeSuperseded(simulationId, supersededResolutionId, null, payload.resolutionType);
    }

    if (payload.resolutionType === 'war_mandate') {
      await ensureWarMandateCanBeProposed(simulationId, payload.warMandateWarId, payload.warMandateSide);
    }

    const measureStateNames = payload.measure ? await ensureUnMeasureCanBeProposed(simulationId, payload.measure) : null;

    const resolutionId = await insertResolutionRecord(
      simulationId,
      payload,
      Number(organizationRow.next_resolution_number ?? 1000),
      timelineRow
    );

    await insertUnResolutionRules(simulationId, resolutionId, payload.rules);

    if (payload.measure) {
      await insertUnResolutionMeasure(simulationId, resolutionId, payload.measure, measureStateNames);
    }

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

    // Predlagac automatski glasa ZA, pa se odmah proverava da li je vecina
    // vec postignuta (npr. kada UN ima samo jednu clanicu).
    const tally = await readUnVoteTally(resolutionVoteTarget, simulationId, resolutionId);
    const outcome = resolveAutomaticVoteOutcome(tally);

    if (outcome) {
      await finalizeUnResolution(simulationId, resolutionId, outcome, timelineRow);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { createUnResolution };
