import { all } from '../config/database.js';
import { countNoVotes, countYesVotes, mapVotesByKey } from './simulationUnReadMappers.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';
import { mapUnMeasuresByResolutionId } from './simulationUnMeasureRepository.js';

function groupResolutionRules(rules) {
  return {
    restrictions: rules.filter((rule) => rule.kind === 'restriction'),
    limits: rules.filter((rule) => rule.kind === 'limit'),
    sanctions: rules.filter((rule) => rule.kind === 'sanction')
  };
}

function resolveUnResolutionLifecycleState(resolutionRow, rules, measure = null) {
  const storedResolutionType = resolutionRow.resolution_type ?? 'policy';
  const isWarMandate = storedResolutionType === 'policy' && Boolean(resolutionRow.war_mandate_side);
  const resolutionType = measure
    ? measure.measureType
    : isWarMandate
      ? 'war_mandate'
      : storedResolutionType === 'policy' && resolutionRow.replaces_resolution_id != null
        ? 'replacement'
        : storedResolutionType;
  const isRevoked = Number(resolutionRow.is_revoked ?? 0) === 1;
  const hasPermanentEffects = storedResolutionType === 'policy' && rules.length > 0;
  const isMandateInForce = isWarMandate && resolutionRow.mandate_war_status === 'active';
  const isMeasureInForce = Boolean(measure?.isInForce);

  return {
    resolutionType,
    isRevoked,
    hasPermanentEffects,
    isEnforced:
      resolutionRow.status === 'adopted' && !isRevoked && (hasPermanentEffects || isMandateInForce || isMeasureInForce)
  };
}

function mapWarMandate(row) {
  if (!row.war_mandate_side) {
    return null;
  }

  return {
    warId: row.war_mandate_war_id === null ? null : Number(row.war_mandate_war_id),
    warName: row.mandate_war_name ?? 'Obrisan rat',
    warStatus: row.mandate_war_status ?? 'completed',
    side: row.war_mandate_side,
    sideName: (row.war_mandate_side === 'A' ? row.mandate_war_side_a_name : row.mandate_war_side_b_name)
      ?? `Strana ${row.war_mandate_side}`
  };
}

async function readUnResolutions(simulationId, activeMemberStateIds) {
  const resolutionRows = await all(
    `
      SELECT
        res.id,
        res.resolution_number,
        res.title,
        res.description,
        res.proposer_state_id,
        proposer_state.name AS proposer_state_name,
        proposer_state.is_confederation AS proposer_state_is_confederation,
        res.status,
        res.resolution_type,
        res.repeals_resolution_id,
        repealed_resolution.resolution_number AS repealed_resolution_number,
        repealed_resolution.title AS repealed_resolution_title,
        res.replaces_resolution_id,
        replaced_resolution.resolution_number AS replaced_resolution_number,
        replaced_resolution.title AS replaced_resolution_title,
        res.is_revoked,
        res.revoked_year,
        res.revoked_month,
        res.revoked_by_resolution_id,
        revoking_resolution.resolution_number AS revoked_by_resolution_number,
        revoking_resolution.title AS revoked_by_resolution_title,
        revoking_resolution.resolution_type AS revoked_by_stored_resolution_type,
        revoking_resolution.replaces_resolution_id AS revoked_by_replaces_resolution_id,
        res.target_scope,
        res.target_state_id,
        target_state.name AS target_state_name,
        target_state.is_confederation AS target_state_is_confederation,
        res.created_year,
        res.created_month,
        res.decided_year,
        res.decided_month,
        res.war_mandate_war_id,
        res.war_mandate_side,
        mandate_war.name AS mandate_war_name,
        mandate_war.status AS mandate_war_status,
        mandate_war.side_a_name AS mandate_war_side_a_name,
        mandate_war.side_b_name AS mandate_war_side_b_name
      FROM simulation_un_resolutions res
      INNER JOIN simulation_states proposer_state
        ON proposer_state.id = res.proposer_state_id
      LEFT JOIN simulation_states target_state
        ON target_state.id = res.target_state_id
      LEFT JOIN simulation_un_resolutions repealed_resolution
        ON repealed_resolution.id = res.repeals_resolution_id
      LEFT JOIN simulation_un_resolutions replaced_resolution
        ON replaced_resolution.id = res.replaces_resolution_id
      LEFT JOIN simulation_un_resolutions revoking_resolution
        ON revoking_resolution.id = res.revoked_by_resolution_id
      LEFT JOIN simulation_wars mandate_war
        ON mandate_war.id = res.war_mandate_war_id
      WHERE res.simulation_id = ?
      ORDER BY res.resolution_number DESC, res.id DESC;
    `,
    [simulationId]
  );
  const resolutionVoteRows = await all(
    `
      SELECT
        vote.resolution_id,
        vote.voter_state_id,
        vote.vote,
        voter_state.name AS voter_state_name,
        voter_state.is_confederation AS voter_state_is_confederation
      FROM simulation_un_resolution_votes vote
      INNER JOIN simulation_states voter_state
        ON voter_state.id = vote.voter_state_id
      WHERE vote.simulation_id = ?
      ORDER BY vote.id ASC;
    `,
    [simulationId]
  );
  const votesByResolutionId = mapVotesByKey(resolutionVoteRows, 'resolution_id');
  const rulesByResolutionId = await mapUnResolutionRulesByResolutionId(simulationId);
  const measuresByResolutionId = await mapUnMeasuresByResolutionId(simulationId);

  return resolutionRows.map((row) => {
    const votes = (votesByResolutionId.get(Number(row.id)) ?? []).filter((vote) =>
      activeMemberStateIds.has(Number(vote.voterStateId))
    );
    const rules = rulesByResolutionId.get(Number(row.id)) ?? [];
    const measure = measuresByResolutionId.get(Number(row.id)) ?? null;
    const { resolutionType, isRevoked, hasPermanentEffects, isEnforced } =
      resolveUnResolutionLifecycleState(row, rules, measure);

    return {
      id: Number(row.id),
      resolutionNumber: Number(row.resolution_number),
      title: row.title,
      description: row.description,
      proposerStateId: Number(row.proposer_state_id),
      proposerStateName: row.proposer_state_name,
      proposerIsConfederation: Number(row.proposer_state_is_confederation ?? 0) === 1,
      status: row.status,
      resolutionType,
      repealsResolutionId: row.repeals_resolution_id === null ? null : Number(row.repeals_resolution_id),
      repealsResolutionNumber:
        row.repealed_resolution_number === null ? null : Number(row.repealed_resolution_number),
      repealsResolutionTitle: row.repealed_resolution_title ?? null,
      replacesResolutionId: row.replaces_resolution_id === null ? null : Number(row.replaces_resolution_id),
      replacesResolutionNumber:
        row.replaced_resolution_number === null ? null : Number(row.replaced_resolution_number),
      replacesResolutionTitle: row.replaced_resolution_title ?? null,
      hasPermanentEffects,
      isRevoked,
      isEnforced,
      revokedYear: row.revoked_year === null ? null : Number(row.revoked_year),
      revokedMonth: row.revoked_month === null ? null : Number(row.revoked_month),
      revokedByResolutionId:
        row.revoked_by_resolution_id === null ? null : Number(row.revoked_by_resolution_id),
      revokedByResolutionNumber:
        row.revoked_by_resolution_number === null ? null : Number(row.revoked_by_resolution_number),
      revokedByResolutionTitle: row.revoked_by_resolution_title ?? null,
      revokedByResolutionType:
        row.revoked_by_resolution_number === null
          ? null
          : row.revoked_by_replaces_resolution_id === null
            ? row.revoked_by_stored_resolution_type
            : 'replacement',
      targetScope: row.target_scope,
      targetStateId: row.target_state_id === null ? null : Number(row.target_state_id),
      targetStateName: row.target_state_name ?? null,
      targetStateIsConfederation: Number(row.target_state_is_confederation ?? 0) === 1,
      warMandate: mapWarMandate(row),
      measure,
      rules,
      ruleGroups: groupResolutionRules(rules),
      createdYear: row.created_year === null ? null : Number(row.created_year),
      createdMonth: row.created_month === null ? null : Number(row.created_month),
      decidedYear: row.decided_year === null ? null : Number(row.decided_year),
      decidedMonth: row.decided_month === null ? null : Number(row.decided_month),
      yesVotes: countYesVotes(votes),
      noVotes: countNoVotes(votes),
      votes
    };
  });
}

export { readUnResolutions, resolveUnResolutionLifecycleState };
