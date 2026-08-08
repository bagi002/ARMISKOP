import { all } from '../config/database.js';
import { countNoVotes, countYesVotes, mapVotesByKey } from './simulationUnReadMappers.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';

function groupResolutionRules(rules) {
  return {
    restrictions: rules.filter((rule) => rule.kind === 'restriction'),
    limits: rules.filter((rule) => rule.kind === 'limit'),
    sanctions: rules.filter((rule) => rule.kind === 'sanction')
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
        res.is_revoked,
        res.revoked_year,
        res.revoked_month,
        res.target_scope,
        res.target_state_id,
        target_state.name AS target_state_name,
        target_state.is_confederation AS target_state_is_confederation,
        res.created_year,
        res.created_month,
        res.decided_year,
        res.decided_month
      FROM simulation_un_resolutions res
      INNER JOIN simulation_states proposer_state
        ON proposer_state.id = res.proposer_state_id
      LEFT JOIN simulation_states target_state
        ON target_state.id = res.target_state_id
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

  return resolutionRows.map((row) => {
    const votes = (votesByResolutionId.get(Number(row.id)) ?? []).filter((vote) =>
      activeMemberStateIds.has(Number(vote.voterStateId))
    );
    const isRevoked = Number(row.is_revoked ?? 0) === 1;
    const rules = rulesByResolutionId.get(Number(row.id)) ?? [];

    return {
      id: Number(row.id),
      resolutionNumber: Number(row.resolution_number),
      title: row.title,
      description: row.description,
      proposerStateId: Number(row.proposer_state_id),
      proposerStateName: row.proposer_state_name,
      proposerIsConfederation: Number(row.proposer_state_is_confederation ?? 0) === 1,
      status: row.status,
      isRevoked,
      isEnforced: row.status === 'adopted' && !isRevoked,
      revokedYear: row.revoked_year === null ? null : Number(row.revoked_year),
      revokedMonth: row.revoked_month === null ? null : Number(row.revoked_month),
      targetScope: row.target_scope,
      targetStateId: row.target_state_id === null ? null : Number(row.target_state_id),
      targetStateName: row.target_state_name ?? null,
      targetStateIsConfederation: Number(row.target_state_is_confederation ?? 0) === 1,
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

export { readUnResolutions };
