import { all } from '../config/database.js';
import { countNoVotes, countYesVotes, mapVotesByKey } from './simulationUnReadMappers.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';
import { resolveUnResolutionLifecycleState } from './simulationUnResolutionLifecycleState.js';
import { mapUnMeasuresByResolutionId } from './simulationUnMeasureRepository.js';
import { mapUnSupersessionsByResolutionId } from './simulationUnSupersessionRepository.js';

const toId = (value) => (value === null || value === undefined ? null : Number(value));

function groupResolutionRules(rules) {
  return {
    restrictions: rules.filter((rule) => rule.kind === 'restriction'),
    limits: rules.filter((rule) => rule.kind === 'limit'),
    sanctions: rules.filter((rule) => rule.kind === 'sanction')
  };
}

// Clanice na koje su upucena pravila rezolucije (REQ-SW-204); koriste se za MMF kredit i iskljucenje.
function collectRuleTargets(rules) {
  const targets = new Map();
  for (const rule of rules) {
    if (rule.targetScope === 'state') targets.set(rule.targetStateId, rule.targetStateName);
  }
  return { targetStateIds: [...targets.keys()], targetStateNames: [...targets.values()] };
}

function mapWarMandate(row) {
  if (!row.war_mandate_side) {
    return null;
  }

  return {
    warId: toId(row.war_mandate_war_id),
    warName: row.mandate_war_name ?? 'Obrisan rat',
    warStatus: row.mandate_war_status ?? 'completed',
    side: row.war_mandate_side,
    sideName: (row.war_mandate_side === 'A' ? row.mandate_war_side_a_name : row.mandate_war_side_b_name)
      ?? `Strana ${row.war_mandate_side}`,
    missionMode: row.war_mandate_mission_mode ?? 'full_support'
  };
}

function mapPeacekeepingMission(row) {
  if (row.peacekeeping_duration_turns == null) return null;
  return {
    durationTurns: Number(row.peacekeeping_duration_turns),
    ...(row.peacekeeping_war_id == null ? {} : {
      warId: Number(row.peacekeeping_war_id), warName: row.peacekeeping_war_name, warStatus: row.peacekeeping_war_status
    })
  };
}

const RESOLUTION_SELECT = `
  SELECT
    res.*,
    proposer_state.name AS proposer_state_name,
    proposer_state.is_confederation AS proposer_state_is_confederation,
    revoking_resolution.resolution_number AS revoked_by_resolution_number,
    revoking_resolution.title AS revoked_by_resolution_title,
    revoking_resolution.resolution_type AS revoked_by_stored_resolution_type,
    mandate_war.name AS mandate_war_name,
    mandate_war.status AS mandate_war_status,
    mandate_war.side_a_name AS mandate_war_side_a_name,
    mandate_war.side_b_name AS mandate_war_side_b_name,
    peacekeeping_war.name AS peacekeeping_war_name,
    peacekeeping_war.status AS peacekeeping_war_status
  FROM simulation_un_resolutions res
  INNER JOIN simulation_states proposer_state ON proposer_state.id = res.proposer_state_id
  LEFT JOIN simulation_un_resolutions revoking_resolution ON revoking_resolution.id = res.revoked_by_resolution_id
  LEFT JOIN simulation_wars mandate_war ON mandate_war.id = res.war_mandate_war_id
  LEFT JOIN simulation_wars peacekeeping_war ON peacekeeping_war.id = res.peacekeeping_war_id
  WHERE res.simulation_id = ?
  ORDER BY res.resolution_number DESC, res.id DESC;
`;

const VOTE_SELECT = `
  SELECT vote.resolution_id, vote.voter_state_id, vote.vote,
    voter_state.name AS voter_state_name, voter_state.is_confederation AS voter_state_is_confederation
  FROM simulation_un_resolution_votes vote
  INNER JOIN simulation_states voter_state ON voter_state.id = vote.voter_state_id
  WHERE vote.simulation_id = ?
  ORDER BY vote.id ASC;
`;

function mapResolutionRow(row, { votes, rules, measures, supersedes }) {
  const lifecycle = resolveUnResolutionLifecycleState(row, rules, measures, supersedes);

  return {
    id: Number(row.id),
    resolutionNumber: Number(row.resolution_number),
    title: row.title,
    description: row.description,
    proposerStateId: Number(row.proposer_state_id),
    proposerStateName: row.proposer_state_name,
    proposerIsConfederation: Number(row.proposer_state_is_confederation ?? 0) === 1,
    status: row.status,
    ...lifecycle,
    supersedes,
    revokedYear: toId(row.revoked_year),
    revokedMonth: toId(row.revoked_month),
    revokedByResolutionId: toId(row.revoked_by_resolution_id),
    revokedByResolutionNumber: toId(row.revoked_by_resolution_number),
    revokedByResolutionTitle: row.revoked_by_resolution_title ?? null,
    revokedByResolutionKind: row.revoked_by_resolution_number === null
      ? null
      : row.revoked_by_stored_resolution_type === 'repeal' ? 'repeal' : 'amendment',
    ...collectRuleTargets(rules),
    warMandate: mapWarMandate(row),
    peacekeepingMission: mapPeacekeepingMission(row),
    measures,
    rules,
    ruleGroups: groupResolutionRules(rules),
    createdYear: toId(row.created_year),
    createdMonth: toId(row.created_month),
    decidedYear: toId(row.decided_year),
    decidedMonth: toId(row.decided_month),
    yesVotes: countYesVotes(votes),
    noVotes: countNoVotes(votes),
    votes
  };
}

async function readUnResolutions(simulationId, activeMemberStateIds) {
  const resolutionRows = await all(RESOLUTION_SELECT, [simulationId]);
  const votesByResolutionId = mapVotesByKey(await all(VOTE_SELECT, [simulationId]), 'resolution_id');
  const rulesByResolutionId = await mapUnResolutionRulesByResolutionId(simulationId);
  const measuresByResolutionId = await mapUnMeasuresByResolutionId(simulationId);
  const supersessionsByResolutionId = await mapUnSupersessionsByResolutionId(simulationId);

  return resolutionRows.map((row) => {
    const id = Number(row.id);
    return mapResolutionRow(row, {
      votes: (votesByResolutionId.get(id) ?? []).filter((vote) => activeMemberStateIds.has(Number(vote.voterStateId))),
      rules: rulesByResolutionId.get(id) ?? [],
      measures: measuresByResolutionId.get(id) ?? [],
      supersedes: supersessionsByResolutionId.get(id) ?? []
    });
  });
}

export { readUnResolutions, resolveUnResolutionLifecycleState };
