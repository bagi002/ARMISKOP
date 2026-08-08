import { all } from '../config/database.js';
import { countNoVotes, countYesVotes, mapVotesByKey } from './simulationUnReadMappers.js';

async function readUnMembershipRequests(simulationId, activeMemberStateIds) {
  const membershipRequestRows = await all(
    `
      SELECT
        req.id,
        req.state_id,
        req.status,
        req.requested_year,
        req.requested_month,
        req.resolved_year,
        req.resolved_month,
        candidate_state.name AS state_name,
        candidate_state.is_confederation AS state_is_confederation
      FROM simulation_un_membership_requests req
      INNER JOIN simulation_states candidate_state
        ON candidate_state.id = req.state_id
      WHERE req.simulation_id = ?
      ORDER BY req.id DESC;
    `,
    [simulationId]
  );
  const membershipRequestVoteRows = await all(
    `
      SELECT
        vote.request_id,
        vote.voter_state_id,
        vote.vote,
        voter_state.name AS voter_state_name,
        voter_state.is_confederation AS voter_state_is_confederation
      FROM simulation_un_membership_request_votes vote
      INNER JOIN simulation_states voter_state
        ON voter_state.id = vote.voter_state_id
      WHERE vote.simulation_id = ?
      ORDER BY vote.id ASC;
    `,
    [simulationId]
  );
  const votesByRequestId = mapVotesByKey(membershipRequestVoteRows, 'request_id');

  return membershipRequestRows.map((row) => {
    const votes = (votesByRequestId.get(Number(row.id)) ?? []).filter((vote) =>
      activeMemberStateIds.has(Number(vote.voterStateId))
    );

    return {
      id: Number(row.id),
      stateId: Number(row.state_id),
      stateName: row.state_name,
      stateIsConfederation: Number(row.state_is_confederation ?? 0) === 1,
      status: row.status,
      requestedYear: row.requested_year === null ? null : Number(row.requested_year),
      requestedMonth: row.requested_month === null ? null : Number(row.requested_month),
      resolvedYear: row.resolved_year === null ? null : Number(row.resolved_year),
      resolvedMonth: row.resolved_month === null ? null : Number(row.resolved_month),
      yesVotes: countYesVotes(votes),
      noVotes: countNoVotes(votes),
      votes
    };
  });
}

async function readUnMembershipEvents(simulationId) {
  const eventRows = await all(
    `
      SELECT
        evt.id,
        evt.state_id,
        evt.event_type,
        evt.event_year,
        evt.event_month,
        member_state.name AS state_name,
        member_state.is_confederation AS state_is_confederation
      FROM simulation_un_membership_events evt
      INNER JOIN simulation_states member_state
        ON member_state.id = evt.state_id
      WHERE evt.simulation_id = ?
      ORDER BY evt.id DESC
      LIMIT 40;
    `,
    [simulationId]
  );

  return eventRows.map((row) => ({
    id: Number(row.id),
    stateId: Number(row.state_id),
    stateName: row.state_name,
    stateIsConfederation: Number(row.state_is_confederation ?? 0) === 1,
    eventType: row.event_type,
    eventYear: row.event_year === null ? null : Number(row.event_year),
    eventMonth: row.event_month === null ? null : Number(row.event_month)
  }));
}

export { readUnMembershipEvents, readUnMembershipRequests };
