import {
  DISSOLUTION_MIN_MEMBERS, DISSOLUTION_VETO_MIN_MEMBERS, VETO_SUBJECT,
  resolveAiDissolutionVote, resolveMemberSeats, tallyDissolutionVotes
} from '../../../../shared/confederation/index.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadDissolutionInventory } from '../../repositories/confederation/dissolutionInventoryRepository.js';
import {
  insertDissolutionRound, listDissolutionMembers, listDissolutionRounds, loadDissolutionMembership, saveDissolutionRound
} from '../../repositories/confederation/dissolutionRepository.js';
import { insertVeto } from '../../repositories/confederation/confederationVetoRepository.js';
import { loadMemberStrengths } from '../../repositories/confederation/memberStrengthRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { listAiControlledStateIds } from '../multiplayer/aiStateControl.js';
import { conflictError, validationError } from '../warErrors.js';
import { hasOpenIndependenceCrisis, isConfederationAtWar } from './confederationCollapseService.js';
import { loadMemberVetoStatuses } from './confederationVetoService.js';
import { applyDissolutionSettlement } from './dissolutionSettlement.js';
import { resolveDissolutionTerms, validateDissolutionArmyNames } from './dissolutionTerms.js';

async function loadContext(simulationId, membership) {
  const confederationId = membership.id;
  const [members, strengths, ai, relations, inventory] = await Promise.all([
    listDissolutionMembers(simulationId, confederationId), loadMemberStrengths(simulationId, confederationId),
    listAiControlledStateIds(simulationId), listRelationRows(simulationId), loadDissolutionInventory(simulationId, confederationId)
  ]);
  const related = new Map();
  for (const { stateAId, stateBId, value } of relations) {
    if (stateAId === confederationId) related.set(stateBId, value);
    if (stateBId === confederationId) related.set(stateAId, value);
  }
  return {
    confederationId, inventory,
    members: members.map((member) => ({
      ...member, seats: resolveMemberSeats(strengths.get(member.stateId)),
      isAi: ai.has(member.stateId), relation: related.get(member.stateId) ?? 0
    }))
  };
}

function presentRound(round) {
  return { ...round, tally: tallyDissolutionVotes(round.members, round.votes) };
}

async function readDissolutionRecord(simulationId, stateId) {
  const membership = await loadDissolutionMembership(simulationId, stateId);
  const rounds = await listDissolutionRounds(simulationId, membership?.id, stateId);
  if (!membership) return { membership: null, rounds: rounds.map(presentRound) };
  const context = await loadContext(simulationId, membership);
  const status = (await loadMemberVetoStatuses(simulationId, [stateId])).get(stateId);
  const round = rounds[0]?.status === 'voting' ? rounds[0] : null;
  return {
    membership, ...context,
    canVeto: context.members.length >= DISSOLUTION_VETO_MIN_MEMBERS && status.available && round?.proposerId !== stateId,
    rounds: rounds.map(presentRound)
  };
}

function getDissolutionRecord(simulationId, stateId) {
  return runExclusive(() => readDissolutionRecord(simulationId, stateId));
}

async function ensureCanNegotiate(simulationId, stateId, context) {
  if (context.members.length < DISSOLUTION_MIN_MEMBERS || !context.members.some((member) => member.stateId === stateId)) {
    throw conflictError('O raspuštanju pregovaraju članice postojeće konfederacije.', 'dissolution_members_missing');
  }
  if (await isConfederationAtWar(simulationId, context.confederationId)
    || await hasOpenIndependenceCrisis(simulationId, context.confederationId)) {
    throw conflictError('Za mirno raspuštanje potrebno je da konfederacija bude u miru, bez otvorene krize nezavisnosti.', 'dissolution_blocked');
  }
}

function sameMembers(current, previous) {
  return current.length === previous.length && current.every((member, index) => member.stateId === previous[index].stateId);
}

async function settleRound(simulationId, context, round, turn) {
  const tally = tallyDissolutionVotes(round.members, round.votes);
  // Članice zadržavaju pravo veta dok sve ne odgovore.
  if (tally.open > 0) return saveDissolutionRound(round);
  if (tally.yes >= tally.needed) {
    resolveDissolutionTerms(round.terms, context.members, context.inventory);
    await validateDissolutionArmyNames(simulationId, round.terms.armies);
    const outcome = await applyDissolutionSettlement(simulationId, context, round.terms, turn);
    return saveDissolutionRound({ ...round, status: 'applied', outcome: { ...outcome, appliedTurn: turn } });
  }
  return saveDissolutionRound({ ...round, status: 'rejected' });
}

async function propose(simulationId, stateId, context, current, payload, turn) {
  const terms = resolveDissolutionTerms(payload.terms, context.members, context.inventory);
  await validateDissolutionArmyNames(simulationId, terms.armies);
  const note = payload.note ?? '';
  if (typeof note !== 'string' || note.trim().length > 1500) {
    throw validationError('Obrazloženje ponude može imati do 1.500 znakova.', 'invalid_dissolution_note');
  }
  if (current) await saveDissolutionRound({ ...current, status: 'superseded' });
  const votes = { [stateId]: 'yes' };
  for (const member of context.members) {
    if (member.stateId !== stateId && member.isAi) {
      votes[member.stateId] = resolveAiDissolutionVote(member, terms, context.members);
    }
  }
  const round = await insertDissolutionRound(simulationId, context.confederationId, {
    proposerId: stateId, previousRoundId: current?.id ?? null, turn, members: context.members,
    terms, note: note.trim(), votes, inventory: context.inventory
  });
  await settleRound(simulationId, context, round, turn);
}

async function vote(simulationId, stateId, context, current, action, turn) {
  if (!current || !sameMembers(context.members, current.members)) {
    throw conflictError('Sastav članstva se promijenio ili ponuda više nije otvorena. Pošalji novu verziju uslova.', 'dissolution_round_changed');
  }
  if (action === 'veto') {
    const status = (await loadMemberVetoStatuses(simulationId, [stateId], turn)).get(stateId);
    if (!status.available || current.proposerId === stateId || context.members.length < DISSOLUTION_VETO_MIN_MEMBERS) {
      throw conflictError('Veto nije dostupan ovoj članici u tekućoj rundi.', 'dissolution_veto_unavailable');
    }
    await insertVeto({ simulationId, memberStateId: stateId, subjectKind: VETO_SUBJECT.DISSOLUTION,
      subjectId: current.id, blocked: 'yes', turnNumber: turn });
    await saveDissolutionRound({ ...current, status: 'vetoed', outcome: { vetoBy: stateId } });
    return;
  }
  if (current.votes[stateId]) throw conflictError('Članica je već glasala o ovoj verziji.', 'dissolution_already_voted');
  await settleRound(simulationId, context, { ...current, votes: { ...current.votes, [stateId]: action } }, turn);
}

async function changeDissolutionRecord(simulationId, stateId, payload) {
  const action = payload?.action;
  if (!['propose', 'yes', 'no', 'veto'].includes(action)) {
    throw validationError('Izaberi ponudu, glas za, glas protiv ili veto.', 'invalid_dissolution_action');
  }
  return runExclusive(async () => {
    await withTransaction(async () => {
      const membership = await loadDissolutionMembership(simulationId, stateId);
      if (!membership) throw conflictError('Država više nije članica konfederacije.', 'dissolution_members_missing');
      const context = await loadContext(simulationId, membership);
      await ensureCanNegotiate(simulationId, stateId, context);
      const [latest] = await listDissolutionRounds(simulationId, context.confederationId, stateId);
      const current = latest?.status === 'voting' ? latest : null;
      if ((payload.roundId ?? null) !== (latest?.id ?? null)) {
        throw conflictError('Uslovi su promijenjeni. Osvježi sporazum prije nastavka.', 'dissolution_round_changed');
      }
      const turn = await findSimulationTurnNumber(simulationId);
      if (action === 'propose') await propose(simulationId, stateId, context, current, payload, turn);
      else await vote(simulationId, stateId, context, current, action, turn);
    });
    return getDissolutionRecord(simulationId, stateId);
  });
}

export { changeDissolutionRecord, getDissolutionRecord };
