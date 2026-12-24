import {
  JOIN_VOTE_KIND, UPRISING_INITIATIVE_SUPPORT_MIN, VETO_SUBJECT, applyJoinVetoes, normalizeMemberStance, pickAiJoinVeto,
  describeSeats, resolveMemberSeats, resolveUprisingSupport, tallyJoinVotes, tallyUprisingJoinVotes
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStrengthRepository.js';
import { listConfederationUprisings } from '../../repositories/confederation/uprisingConfederationRepository.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listDecisionsByKindSince, resolvePendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { applyConfederationVetoes } from './confederationVetoService.js';

// Glasanje clanica o prijemu u konfederaciju (REQ-SW-733). AI clanice glasaju po odnosu, a clanica koju vodi igrac
// dobija odluku confederation_join_vote; potvrda je glas za, a odbijena, istekla ili neodgovorena nije podrska.
async function listMembers(simulationId, confederationId) {
  return all(
    `SELECT s.id, s.name, s.player_id, m.power_bias, m.independence_desire FROM simulation_confederation_members m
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

function relationsOf(rows, stateId) {
  const relations = new Map();
  rows.forEach((row) => {
    if (row.stateAId === stateId) relations.set(row.stateBId, row.value);
    if (row.stateBId === stateId) relations.set(row.stateAId, row.value);
  });
  return relations;
}

// joinDecision: odluka confederation_join ili null za procjenu prije zahtjeva.
// initiative: prijem na ponudu same konfederacije (REQ-SW-806); vazi i payload.initiative odluke.
// Glasovi se broje u poslanicima po snazi clanice (REQ-SW-897); veto clanice obara prijem. settle: AI veto se upisuje.
async function loadJoinTally(simulationId, confederationId, candidateId, joinDecision = null, { initiative = false, settle = false } = {}) {
  const tally = await loadJoinTallyBeforeVeto(simulationId, confederationId, candidateId, joinDecision, initiative);
  return applyConfederationVetoes(simulationId, tally, {
    kind: VETO_SUBJECT.JOIN, subjectId: joinDecision?.id ?? null, settle, pickAi: pickAiJoinVeto, applyTo: applyJoinVetoes
  });
}

async function loadJoinTallyBeforeVeto(simulationId, confederationId, candidateId, joinDecision, initiative) {
  const strengths = await loadMemberStrengths(simulationId, confederationId);
  const votes = await listVotes(simulationId, joinDecision);
  const rows = await listRelationRows(simulationId);
  const relations = relationsOf(rows, candidateId);
  // Kandidat nastao ustankom protiv sadasnje clanice (REQ-SW-775).
  const [uprising] = await listConfederationUprisings(simulationId, { stateId: candidateId, confederationId });
  const attackedRelations = uprising ? relationsOf(rows, Number(uprising.targetId)) : null;
  const members = [];
  for (const member of await listMembers(simulationId, confederationId)) {
    const stateId = Number(member.id);
    if (stateId === candidateId) continue;
    const relation = relations.get(stateId) ?? 0;
    const support = attackedRelations ? resolveUprisingSupport({
      relation, attackedRelation: attackedRelations.get(stateId) ?? 0, isAttacked: stateId === Number(uprising.targetId),
      stance: normalizeMemberStance({ powerBias: member.power_bias, independenceDesire: member.independence_desire }).stance
    }) : relation;
    members.push({
      stateId, name: member.name, seats: resolveMemberSeats(strengths.get(stateId)), relation, support,
      isAttacked: Boolean(uprising) && stateId === Number(uprising.targetId),
      atWar: await areStatesAtWar(simulationId, stateId, candidateId),
      playerVote: playerVoteOf(member, votes, joinDecision)
    });
  }
  // Ustanak na teritoriji konfederacije (REQ-SW-797): napadnuta clanica nema veto, dovoljna je polovina ostalih.
  if (!uprising) return tallyJoinVotes(members);
  const byConfederation = initiative || Boolean(joinDecision?.payload?.initiative);
  return tallyUprisingJoinVotes(members, byConfederation ? { minSupport: UPRISING_INITIATIVE_SUPPORT_MIN } : {});
}

// Poziva se u transakciji koja pravi zahtjev; createDecision je createPendingDecision (bez kruznog importa).
async function requestPlayerVotes(simulationId, joinDecision, createDecision) {
  const { memberId, memberName, confederationName } = joinDecision.payload;
  const tally = await loadJoinTally(simulationId, joinDecision.stateId, Number(memberId));
  for (const ballot of tally.ballots.filter((entry) => entry.vote === 'open')) {
    await createDecision({
      simulationId, stateId: ballot.stateId, post: 'foreign', optionKey: 'foreign.consent', kind: JOIN_VOTE_KIND,
      payload: { joinDecisionId: joinDecision.id, confederationId: joinDecision.stateId, confederationName, memberId, memberName },
      summary: `Glasanje: prijem države ${memberName} u konfederaciju ${confederationName} (naš odnos ${Math.round(ballot.relation)}; treba ${tally.needed} od ${tally.total} poslanika; ${describeSeats(ballot.seats)} naše republike).`,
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

// Upisuje AI veto prije izvrsenja odluke o prijemu (van savepoint-a izvrsioca, da se pravo trosi i kad prijem padne).
async function settleJoinVetoes(simulationId, joinDecision) {
  const { memberId } = joinDecision.payload;
  return loadJoinTally(simulationId, joinDecision.stateId, Number(memberId), joinDecision, { settle: true });
}

export { closeOpenVotes, isWaitingForVotes, loadJoinTally, requestPlayerVotes, settleJoinVetoes };
