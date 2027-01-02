import { resolveStateUnDenial } from '../../repositories/confederation/confederationRulesGuard.js';
import { SECESSION_UN_LOBBY_PARAMS } from '../../../../shared/confederation/index.js';
import { executeSecessionLobby, planSecessionLobby } from '../confederation/secessionLobbyService.js';
import { decideMembershipVote, decideResolutionVote, resolveSurplus, roundDown, summarizeResolution } from '../../../../shared/government/index.js';
import { getSimulationUnSnapshot } from '../../repositories/simulationUnReadRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { loadBudgetDecision } from '../../repositories/premier/budgetDecisionRepository.js';
import { resolveFreeForeign } from '../finance/capitalNeedService.js';
import { loadFinanceState } from '../finance/financeContext.js';
import {
  createUnBudgetTransferRecord, createUnMembershipRequestRecord, createUnResolutionRecord, endUnMembershipRecord, voteUnMembershipRequestRecord,
  voteUnResolutionRecord
} from '../simulationUnService.js';
import { buildResolutionPayload, planLeaveUn, planUnProposal } from './foreignUnProposals.js';

// UN politika (REQ-SW-437, REQ-SW-446, REQ-SW-447): clanstvo i izlazak, glasanje, predlozi rezolucija i dobrovoljne uplate.
function hasVoted(item, stateId) {
  return (item.votes ?? []).some((vote) => Number(vote.voterStateId) === stateId);
}

function planVotes(world, params, snapshot, wars) {
  const actions = [];
  const notes = [];
  const un = {
    wars, resolutions: snapshot.resolutions, treasuryBudget: snapshot.treasuryBudget,
    budgets: new Map(snapshot.memberStates.map((member) => [member.stateId, member.budget]))
  };
  snapshot.membershipRequests.filter((request) => request.status === 'pending' && request.stateId !== world.stateId && !hasVoted(request, world.stateId))
    .forEach((request) => {
      const applicantId = Number(request.stateId);
      const opposedInWar = (leftIds, rightId) => wars.some((war) => {
        const onA = (war.sides.A ?? []).includes(rightId);
        const onB = (war.sides.B ?? []).includes(rightId);
        if (!onA && !onB) return false;
        const theirSide = onA ? 'A' : 'B';
        const other = theirSide === 'A' ? 'B' : 'A';
        return leftIds.some((id) => (war.sides[other] ?? []).includes(id));
      });
      const verdict = decideMembershipVote(world.relationOf(world.stateId, applicantId), params, {
        isEnemy: world.enemies.has(applicantId),
        isAlly: world.allies.has(applicantId),
        enemyOfAlly: opposedInWar([...world.allies], applicantId),
        atWarWithApplicant: opposedInWar([...world.ownStates], applicantId)
      });
      actions.push({ type: 'membershipVote', id: request.id, vote: verdict.vote, reason: `Članstvo ${request.stateName}: ${verdict.vote === 'yes' ? 'za' : 'protiv'} (${verdict.reason})` });
    });
  // MMF krediti su vezani za rezoluciju preko resolution_id, a ne u samoj rezoluciji (REQ-SW-718).
  const imfByResolution = new Map();
  (snapshot.imfLoans ?? []).filter((loan) => loan.resolutionId !== null && loan.status === 'proposed').forEach((loan) => {
    if (!imfByResolution.has(loan.resolutionId)) imfByResolution.set(loan.resolutionId, []);
    imfByResolution.get(loan.resolutionId).push(loan);
  });
  snapshot.resolutions.filter((resolution) => resolution.status === 'pending' && !hasVoted(resolution, world.stateId)).forEach((resolution) => {
    const loans = imfByResolution.get(resolution.id) ?? [];
    const withLoans = loans.length ? { ...resolution, imfLoanIds: loans.map((loan) => loan.id), imfLoans: loans } : resolution;
    const verdict = decideResolutionVote({
      ...summarizeResolution(withLoans, world, un),
      proposerRelation: world.relationOf(world.stateId, resolution.proposerStateId)
    }, params);
    if (verdict.vote === 'none') notes.push(`Rezolucija ${resolution.resolutionNumber}: uzdržan (${verdict.reason}).`);
    else actions.push({ type: 'resolutionVote', id: resolution.id, vote: verdict.vote, reason: `Rezolucija ${resolution.resolutionNumber} "${resolution.title}": ${verdict.vote === 'yes' ? 'za' : 'protiv'} (${verdict.reason})` });
  });
  return { actions, notes };
}

// Ratovi sa kontekstom pravila UN mandata (maticna strana, teske povrede) iz pregleda UN-a (REQ-SW-782).
async function listWarsWithUnContext(world, snapshot) {
  const contexts = new Map(snapshot.mandateWarOptions.map((option) => [option.warId, option]));
  return (await listActiveWarSides(world.simulationId)).map((war) => {
    const { isUprising = false, parentSide = null, violations = { A: [], B: [] } } = contexts.get(war.warId) ?? {};
    return { ...war, isUprising, parentSide, violations };
  });
}

async function planUnPolicy(world, params) {
  const snapshot = await getSimulationUnSnapshot(world.simulationId);
  const member = snapshot.memberStates.some((entry) => entry.stateId === world.stateId);
  if (!member) {
    const pending = snapshot.membershipRequests.some((request) => request.stateId === world.stateId && request.status === 'pending');
    if (!params.joinUn) return { actions: [], skipped: [], notes: ['Država nije članica UN; traženje članstva nije uključeno.'] };
    // Konfederacija moze zabraniti republici clanstvo u UN (REQ-SW-611).
    const unDenial = await resolveStateUnDenial(world.simulationId, world.stateId);
    if (unDenial) return { actions: [], skipped: [unDenial], notes: [] };
    if (pending) return { actions: [], skipped: [], notes: ['Zahtjev za članstvo u UN čeka glasanje.'] };
    if (params.leaveUn && world.unMeasureCount >= params.leaveUnMeasures) {
      return { actions: [], skipped: [], notes: [`Ne traži članstvo dok na nas važi ${world.unMeasureCount} mjera UN.`] };
    }
    return { actions: [{ type: 'join', reason: 'Zahtjev za članstvo u UN' }], skipped: [], notes: [] };
  }
  const leave = planLeaveUn(world, params);
  if (leave) return { actions: [leave], skipped: [], notes: [] };
  const wars = await listWarsWithUnContext(world, snapshot);
  const { actions, notes } = planVotes(world, params, snapshot, wars);
  const proposal = await planUnProposal(world, params, snapshot, wars);
  if (proposal) actions.push(proposal);
  if (params.contributionPercent > 0) {
    const finance = await loadFinanceState(world.simulationId, world.stateId);
    const free = finance ? resolveFreeForeign(finance, await loadBudgetDecision(world.stateId)) : 0;
    const amount = finance ? roundDown(resolveSurplus(free, finance.foreignMandatory, params.contributionKeepTurns) * params.contributionPercent / 100) : 0;
    if (amount > 0) actions.push({ type: 'contribution', amount, reason: `Dobrovoljna uplata UN ${eur(amount)}` });
    else notes.push(`Spoljna kasa nema višak iznad obaveza za ${params.contributionKeepTurns} poteza za uplatu UN.`);
  }
  return { actions, skipped: [], notes: actions.length || notes.length ? notes : ['Nema glasanja ni uplata.'] };
}

// Republika u ratu za nezavisnost lobira (Issue #322, REQ-SW-847): u UN trazi clanstvo, mandat, misiju i sankcije
// bez obzira na zastavice mandata, a kod drugih republika svaki potez popravlja odnos.
async function planUn(world, params) {
  const lobby = await planSecessionLobby(world);
  const plan = await planUnPolicy(world, lobby ? { ...params, ...SECESSION_UN_LOBBY_PARAMS } : params);
  if (!lobby) return plan;
  return { ...plan, actions: [...lobby.actions, ...plan.actions], notes: [...(plan.notes ?? []), 'Rat za nezavisnost: lobiranje u UN i kod drugih republika.'] };
}

async function executeUn({ simulationId, world, plan, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => {
      if (action.type === 'lobby') return executeSecessionLobby(simulationId, world, action, turnNumber);
      if (action.type === 'join') return createUnMembershipRequestRecord(simulationId, { stateId: world.stateId });
      if (action.type === 'membershipVote') return voteUnMembershipRequestRecord(simulationId, action.id, { voterStateId: world.stateId, vote: action.vote });
      if (action.type === 'resolutionVote') return voteUnResolutionRecord(simulationId, action.id, { voterStateId: world.stateId, vote: action.vote });
      if (action.type === 'contribution') return createUnBudgetTransferRecord(simulationId, { fromStateId: world.stateId, amount: action.amount });
      if (action.type === 'leave') return endUnMembershipRecord(simulationId, world.stateId, { mode: 'withdrawal' });
      return createUnResolutionRecord(simulationId, buildResolutionPayload(world, action));
    });
  }
}

const UN_HANDLER = Object.freeze({ plan: planUn, execute: executeUn });

export { UN_HANDLER };
