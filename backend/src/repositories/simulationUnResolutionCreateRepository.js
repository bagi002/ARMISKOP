import { ensurePeacekeepingWarAvailable } from './un/unPeacekeepingRepository.js';
import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { attachImfLoansToResolution } from './simulationUnImfLoanApprovalRepository.js';
import { finalizeUnResolution } from './simulationUnResolutionDecisionRepository.js';
import { ensureResolutionCanBeSuperseded } from './simulationUnResolutionLifecycleRepository.js';
import { insertUnResolutionRules } from './simulationUnResolutionRuleRepository.js';
import { listUnRuleTargetStateIds } from './simulationUnRuleCatalog.js';
import { insertUnSupersessions } from './simulationUnSupersessionRepository.js';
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
        war_mandate_side,
        war_mandate_mission_mode,
        peacekeeping_duration_turns,
        peacekeeping_war_id
      )
      VALUES (?, ?, ?, ?, ?, 'pending', ?, NULL, NULL, 'global', NULL, ?, ?, 1, ?, ?, ?, ?, ?);
    `,
    [
      simulationId,
      resolutionNumber,
      payload.title,
      payload.description,
      payload.proposerStateId,
      payload.storageResolutionType,
      timelineRow?.current_year === undefined ? null : Number(timelineRow.current_year),
      timelineRow?.current_month === undefined ? null : Number(timelineRow.current_month),
      payload.warMandate?.warId ?? null,
      payload.warMandate?.side ?? null,
      payload.warMandate?.missionMode ?? null,
      payload.peacekeepingMission?.durationTurns ?? null,
      payload.peacekeepingMission?.warId ?? null
    ]
  );

  return Number(insertResolutionResult.lastID);
}

async function createUnResolution(simulationId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureActiveUnMember(simulationId, payload.proposerStateId, 'Predlagač mora biti aktivna članica UN.');

  for (const targetStateId of listUnRuleTargetStateIds(payload.rules)) {
    await ensureActiveUnMember(simulationId, targetStateId, 'Ciljna članica pravila mora biti aktivna članica UN.');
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
    for (const targetResolutionId of payload.supersedesResolutionIds) {
      await ensureResolutionCanBeSuperseded(simulationId, targetResolutionId);
    }

    if (payload.warMandate) {
      await ensureWarMandateCanBeProposed(simulationId, payload.warMandate.warId, payload.warMandate);
    }

    if (payload.peacekeepingMission?.warId) {
      await ensurePeacekeepingWarAvailable(simulationId, payload.peacekeepingMission.warId);
    }
    const measureStateNames = [];
    for (const measure of payload.measures) {
      measureStateNames.push(await ensureUnMeasureCanBeProposed(simulationId, measure));
    }

    const resolutionId = await insertResolutionRecord(
      simulationId,
      payload,
      Number(organizationRow.next_resolution_number ?? 1000),
      timelineRow
    );

    await insertUnSupersessions(simulationId, resolutionId, payload.supersedesResolutionIds);
    await insertUnResolutionRules(simulationId, resolutionId, payload.rules);
    await attachImfLoansToResolution(simulationId, resolutionId, payload.imfLoanIds ?? []);

    for (const [index, measure] of payload.measures.entries()) {
      await insertUnResolutionMeasure(simulationId, resolutionId, measure, measureStateNames[index]);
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
