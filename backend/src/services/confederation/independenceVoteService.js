import {
  INDEPENDENCE_VOTE, INDEPENDENCE_VOTE_KIND, VETO_SUBJECT, applyIndependenceVetoes, normalizeMemberStance,
  pickAiIndependenceVeto, resolveMemberSeats, tallyIndependenceVotes
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { areStatesAtWar } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listDecisionsByKindSince, resolvePendingDecision } from '../../repositories/government/pendingDecisionRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStrengthRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadLatestArmyPoints, loadOwnArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { applyConfederationVetoes } from './confederationVetoService.js';

// Glasanje clanica o odgovoru na proglasenje nezavisnosti (REQ-SW-802). AI clanice glasaju po pravilu iz shared/,
// clanica koju vodi igrac dobija odluku independence_vote: potvrda = mir, odbijanje = rat, bez odgovora = ne racuna se.
async function listMembers(simulationId, confederationId) {
  return all(
    `SELECT s.id, s.name, s.player_id, m.power_bias, m.independence_desire FROM simulation_confederation_members m
     INNER JOIN simulation_states s ON s.id = m.member_state_id
     WHERE m.simulation_id = ? AND m.confederation_state_id = ? ORDER BY s.id;`,
    [simulationId, confederationId]
  );
}

async function listIndependenceVotes(simulationId, crisisId, sinceTurn) {
  return (await listDecisionsByKindSince(simulationId, INDEPENDENCE_VOTE_KIND, Number(sinceTurn) || 0))
    .filter((vote) => Number(vote.payload.crisisId) === Number(crisisId));
}

function playerVoteOf(stateId, votes) {
  const vote = votes.find((entry) => entry.stateId === stateId);
  if (vote?.status === PENDING_DECISION_STATUS.CONFIRMED) return INDEPENDENCE_VOTE.PEACEFUL;
  if (vote?.status === PENDING_DECISION_STATUS.REJECTED) return INDEPENDENCE_VOTE.WAR;
  return vote?.status === PENDING_DECISION_STATUS.PENDING ? INDEPENDENCE_VOTE.OPEN : INDEPENDENCE_VOTE.ABSTAIN;
}

function relationLookup(rows, stateId) {
  const relations = new Map();
  rows.forEach((row) => {
    if (row.stateAId === stateId) relations.set(row.stateBId, row.value);
    if (row.stateBId === stateId) relations.set(row.stateAId, row.value);
  });
  return relations;
}

// Snaga clanice = vojni poeni kao u odnosu snaga kod otcjepljenja (REQ-SW-760); bez statistike poteza direktni poeni.
async function loadStrengths(simulationId) {
  const latest = await loadLatestArmyPoints(simulationId);
  const own = await loadOwnArmyPoints(simulationId);
  return (stateId) => latest.get(stateId) ?? own.get(stateId) ?? 0;
}

// crisis: { id, confederationStateId, republicStateId, declaredTurn }.
// Glasovi su u poslanicima po snazi clanice, a veto clanice obara ishod (REQ-SW-897). settle: AI veto se upisuje.
async function loadIndependenceTally(simulationId, crisis, { settle = false } = {}) {
  const tally = await loadIndependenceTallyBeforeVeto(simulationId, crisis);
  return applyConfederationVetoes(simulationId, tally, {
    kind: VETO_SUBJECT.INDEPENDENCE, subjectId: Number(crisis.id), settle, pickAi: pickAiIndependenceVeto, applyTo: applyIndependenceVetoes
  });
}

async function loadIndependenceTallyBeforeVeto(simulationId, crisis) {
  const seatStrengths = await loadMemberStrengths(simulationId, crisis.confederationStateId);
  const republicId = Number(crisis.republicStateId);
  const votes = await listIndependenceVotes(simulationId, crisis.id, crisis.declaredTurn);
  const relations = relationLookup(await listRelationRows(simulationId), republicId);
  const nations = await loadStateNationalityMap(simulationId);
  const strengthOf = await loadStrengths(simulationId);
  const members = [];
  for (const member of await listMembers(simulationId, crisis.confederationStateId)) {
    const stateId = Number(member.id);
    if (stateId === republicId) continue;
    const stance = normalizeMemberStance({ powerBias: member.power_bias, independenceDesire: member.independence_desire }).stance;
    const nation = nations.get(stateId);
    members.push({
      stateId,
      name: member.name,
      seats: resolveMemberSeats(seatStrengths.get(stateId)),
      isPlayer: member.player_id !== null,
      playerVote: member.player_id !== null ? playerVoteOf(stateId, votes) : null,
      relation: relations.get(stateId) ?? 0,
      sameNation: nation != null && nation === nations.get(republicId),
      powerBias: stance.powerBias,
      independenceDesire: stance.independenceDesire,
      atWar: await areStatesAtWar(simulationId, stateId, republicId),
      strength: strengthOf(stateId)
    });
  }
  return tallyIndependenceVotes(members);
}

// Poziva se u transakciji proglasenja; createDecision je createPendingDecision (bez kruznog importa).
async function requestIndependenceVotes(simulationId, { crisisId, confederation, republic, turnNumber }, createDecision) {
  for (const member of await listMembers(simulationId, confederation.id)) {
    if (member.player_id === null || Number(member.id) === Number(republic.id)) continue;
    await createDecision({
      simulationId, stateId: Number(member.id), post: 'foreign', optionKey: 'foreign.consent', kind: INDEPENDENCE_VOTE_KIND,
      payload: { crisisId, confederationId: confederation.id, confederationName: confederation.name, republicId: republic.id, republicName: republic.name },
      summary: `Glasanje: ${republic.name} je proglasila nezavisnost od ${confederation.name}. Pustiti je mirno ili rat? Odlucuje prosta vecina poslanika clanica; veto je moguc jednom u dvije godine.`,
      visibleTurn: turnNumber
    });
  }
}

// U potezu proglasenja konfederacija ceka glas igraca; od sledeceg poteza odlucuje i bez njega.
async function isWaitingForIndependenceVotes(simulationId, { crisisId, sinceTurn }, turnNumber) {
  if (Number(turnNumber) > Number(sinceTurn)) return false;
  return (await listIndependenceVotes(simulationId, crisisId, sinceTurn))
    .some((vote) => vote.status === PENDING_DECISION_STATUS.PENDING);
}

async function closeIndependenceVotes(simulationId, { crisisId, sinceTurn }, turnNumber, note) {
  for (const vote of await listIndependenceVotes(simulationId, crisisId, sinceTurn)) {
    if (vote.status === PENDING_DECISION_STATUS.PENDING) {
      await resolvePendingDecision(vote.id, { status: PENDING_DECISION_STATUS.EXPIRED, turnNumber, note });
    }
  }
}

export { closeIndependenceVotes, isWaitingForIndependenceVotes, loadIndependenceTally, requestIndependenceVotes };
