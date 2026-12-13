import { JOIN_VOTE_KIND, tallyJoinVotes } from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listDecisionsByKindSince, resolvePendingDecision } from '../../repositories/government/pendingDecisionRepository.js';

// Glasanje clanica o prijemu u konfederaciju (REQ-SW-733). AI clanice glasaju po odnosu, a clanica koju vodi igrac
// dobija odluku confederation_join_vote; potvrda je glas za, a odbijena, istekla ili neodgovorena nije podrska.
async function listMembers(simulationId, confederationId) {
  return all(
    `SELECT s.id, s.name, s.player_id FROM simulation_confederation_members m
     INNER JOIN simulation_states s ON s.id = m.member_state_id
     WHERE m.simulation_id = ? AND m.confederation_state_id = ? ORDER BY s.id;`,
    [simulationId, confederationId]
  );
}

async function listVotes(simulationId, joinDecision) {
  if (!joinDecision?.id) return [];
  return (await listDecisionsByKindSince(simulationId, JOIN_VOTE_KIND, joinDecision.createdTurn ?? 0))
    .filter((vote) => Number(vote.payload.joinDecisionId) === Number(joinDecision.id));
}

function playerVoteOf(member, votes, joinDecision) {
  if (member.player_id === null) return null;
  // Prije slanja zahtjeva glas igraca jos nije poznat.
  if (!joinDecision) return 'open';
  const vote = votes.find((entry) => entry.stateId === Number(member.id));
  if (vote?.status === PENDING_DECISION_STATUS.CONFIRMED) return 'yes';
  return vote?.status === PENDING_DECISION_STATUS.PENDING ? 'open' : 'no';
}

// joinDecision: odluka confederation_join ili null za procjenu prije zahtjeva.
async function loadJoinTally(simulationId, confederationId, candidateId, joinDecision = null) {
  const votes = await listVotes(simulationId, joinDecision);
  const relations = new Map();
  (await listRelationRows(simulationId)).forEach((row) => {
    if (row.stateAId === candidateId) relations.set(row.stateBId, row.value);
    if (row.stateBId === candidateId) relations.set(row.stateAId, row.value);
  });
  const members = [];
  for (const member of await listMembers(simulationId, confederationId)) {
    const stateId = Number(member.id);
    if (stateId === candidateId) continue;
    members.push({
      stateId, name: member.name, relation: relations.get(stateId) ?? 0,
      atWar: await areStatesAtWar(simulationId, stateId, candidateId),
      playerVote: playerVoteOf(member, votes, joinDecision)
    });
  }
  return tallyJoinVotes(members);
}

// Poziva se u transakciji koja pravi zahtjev; createDecision je createPendingDecision (bez kruznog importa).
async function requestPlayerVotes(simulationId, joinDecision, createDecision) {
  const { memberId, memberName, confederationName } = joinDecision.payload;
  const tally = await loadJoinTally(simulationId, joinDecision.stateId, Number(memberId));
  for (const ballot of tally.ballots.filter((entry) => entry.vote === 'open')) {
    await createDecision({
      simulationId, stateId: ballot.stateId, post: 'foreign', optionKey: 'foreign.consent', kind: JOIN_VOTE_KIND,
      payload: { joinDecisionId: joinDecision.id, confederationId: joinDecision.stateId, confederationName, memberId, memberName },
      summary: `Glasanje: prijem drzave ${memberName} u konfederaciju ${confederationName} (nas odnos ${Math.round(ballot.relation)}; treba ${tally.needed} od ${tally.total} glasova).`,
      visibleTurn: joinDecision.visibleTurn
    });
  }
}

// U potezu zahtjeva se ceka glas igraca; u sledecem se odlucuje i bez njega.
async function isWaitingForVotes(simulationId, joinDecision, turnNumber) {
  if (turnNumber > joinDecision.createdTurn) return false;
  return (await listVotes(simulationId, joinDecision)).some((vote) => vote.status === PENDING_DECISION_STATUS.PENDING);
}

async function closeOpenVotes(simulationId, joinDecision, turnNumber, note) {
  for (const vote of await listVotes(simulationId, joinDecision)) {
    if (vote.status === PENDING_DECISION_STATUS.PENDING) {
      await resolvePendingDecision(vote.id, { status: PENDING_DECISION_STATUS.EXPIRED, turnNumber, note });
    }
  }
}

export { closeOpenVotes, isWaitingForVotes, loadJoinTally, requestPlayerVotes };
