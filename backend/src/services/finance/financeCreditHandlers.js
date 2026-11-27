import {
  CREDIT_REJECT_COOLDOWN_TURNS, pickCreditTarget,
  resolveBorrowAmount, resolveCreditInterest, resolveShortfall, resolveSurplus, roundDown
} from '../../../../shared/government/index.js';
import { findProposedImfLoanId, listUnMemberIds } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { listDecisionsByKindSince, listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listRegularStateIds } from '../../repositories/premier/premierWarRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { createUnImfLoanRecord, createUnResolutionRecord } from '../simulationUnService.js';
import { loadFinanceState } from './financeContext.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';

// Uzimanje i davanje kredita (REQ-SW-427, REQ-SW-428); odluku donosi druga drzava (foreign.consent, GM ili vlasnik).
const LENDER_KEEP_TURNS = 4;
const NEED_TURNS = 2;

function openFor(decisions, field, stateId) {
  return decisions.some((decision) => Number(decision.payload[field]) === stateId);
}

async function listCounterparts(world) {
  const regular = await listRegularStateIds(world.simulationId);
  return [...regular].filter((id) => id !== world.stateId && !world.ownStates.has(id) && !world.enemies.has(id));
}

async function findLender(world, amount, params, turnIncomes) {
  const lenders = [];
  for (const id of await listCounterparts(world)) {
    const relation = world.relationOf(world.stateId, id);
    if (relation < params.minRelation) continue;
    const finance = await loadFinanceState(world.simulationId, id, turnIncomes);
    if (!finance || resolveSurplus(finance.foreignBalance, finance.foreignMandatory, LENDER_KEEP_TURNS) < amount) continue;
    lenders.push({ id, name: world.stateNames.get(id) ?? `Drzava ${id}`, relation, interestPercent: resolveCreditInterest(relation) });
  }
  return lenders.sort((left, right) => left.interestPercent - right.interestPercent || left.id - right.id)[0] ?? null;
}

async function planBorrow(world, params) {
  const turnIncomes = await loadStateTurnIncomes(world.simulationId);
  const finance = await loadFinanceState(world.simulationId, world.stateId, turnIncomes);
  if (!finance) return { actions: [], skipped: ['Drzava nema podijeljen budzet.'], notes: [] };
  const shortfall = resolveShortfall(finance, params.coverTurns);
  if (shortfall <= 0) return { actions: [], skipped: [], notes: [`Kase pokrivaju obaveze za ${params.coverTurns} poteza.`] };
  if (openFor(await listOpenDecisionsByKind(world.simulationId, 'credit_request'), 'borrowerId', world.stateId)) {
    return { actions: [], skipped: ['Zahtjev za kredit vec ceka odgovor.'], notes: [] };
  }
  const amount = resolveBorrowAmount({ shortfall, expectedIncome: finance.expectedIncome, debtService: finance.debtService }, params);
  if (amount <= 0) return { actions: [], skipped: [`Manjak ${eur(shortfall)}, ali rate bi presle ${params.maxDebtServicePercent}% priliva.`], notes: [] };
  const lender = await findLender(world, amount, params, turnIncomes);
  if (lender) {
    return {
      actions: [{ type: 'request', lender, amount, reason: `Zahtjev za kredit ${eur(amount)} drzavi ${lender.name} (odnos ${Math.round(lender.relation)}, kamata ${lender.interestPercent}%, ${params.installmentCount} rata)` }],
      skipped: [], notes: [`Manjak kasa za ${params.coverTurns} poteza: ${eur(shortfall)}.`]
    };
  }
  if (!params.useImf) return { actions: [], skipped: ['Nijedna drzava ne moze dati kredit, a MMF nije ukljucen.'], notes: [] };
  if (await findProposedImfLoanId(world.simulationId, world.stateId)) return { actions: [], skipped: ['MMF predlog vec ceka rezoluciju.'], notes: [] };
  const member = (await listUnMemberIds(world.simulationId)).has(world.stateId);
  return {
    actions: [{ type: 'imf', amount, member, reason: `Predlog MMF kredita ${eur(amount)} (kamata ${params.imfInterestPercent}%, ${params.installmentCount} rata)${member ? ' uz rezoluciju UN' : ''}` }],
    skipped: [], notes: [`Nijedna drzava sa odnosom bar ${params.minRelation} nema visak za ${eur(amount)}.`]
  };
}

async function proposeImf(simulationId, world, action, params) {
  await createUnImfLoanRecord(simulationId, {
    proposerStateId: world.stateId, toStateId: world.stateId,
    principalAmount: action.amount, interestPercent: params.imfInterestPercent, installmentCount: params.installmentCount
  });
  if (!action.member) return;
  const loanId = await findProposedImfLoanId(simulationId, world.stateId);
  await createUnResolutionRecord(simulationId, {
    title: `MMF kredit za ${world.stateName}`.slice(0, 120),
    description: `Ministar finansija trazi MMF kredit od ${eur(action.amount)} jer kase ne pokrivaju obaveze.`,
    proposerStateId: world.stateId, resolutionKind: 'new', imfLoanIds: [loanId]
  });
}

async function executeBorrow({ simulationId, world, plan, params, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, async () => {
      if (action.type === 'imf') return proposeImf(simulationId, world, action, params);
      return withTransaction(() => createPendingDecision({
        simulationId, stateId: action.lender.id, post: 'foreign', optionKey: 'foreign.consent', kind: 'credit_request',
        payload: {
          borrowerId: world.stateId, borrowerName: world.stateName, lenderId: action.lender.id, lenderName: action.lender.name,
          amount: action.amount, interestPercent: action.lender.interestPercent, installmentCount: params.installmentCount
        },
        summary: `${world.stateName} trazi kredit ${eur(action.amount)} uz kamatu ${action.lender.interestPercent}% na ${params.installmentCount} rata.`,
        visibleTurn: turnNumber
      }));
    });
  }
}

async function planLend(world, params, turnNumber) {
  const turnIncomes = await loadStateTurnIncomes(world.simulationId);
  const finance = await loadFinanceState(world.simulationId, world.stateId, turnIncomes);
  if (!finance) return { actions: [], skipped: ['Drzava nema podijeljen budzet.'], notes: [] };
  const surplus = resolveSurplus(finance.foreignBalance, finance.foreignMandatory, params.surplusTurns);
  const maxAmount = roundDown(surplus * params.maxLendPercent / 100);
  if (maxAmount <= 0) return { actions: [], skipped: [], notes: [`Spoljna kasa nema visak iznad obaveza za ${params.surplusTurns} poteza.`] };
  if (openFor(await listOpenDecisionsByKind(world.simulationId, 'credit_offer'), 'lenderId', world.stateId)) {
    return { actions: [], skipped: ['Ponuda kredita vec ceka odgovor.'], notes: [] };
  }
  const needy = [];
  for (const id of await listCounterparts(world)) {
    const relation = world.relationOf(world.stateId, id);
    if (relation < params.minRelation) continue;
    const other = await loadFinanceState(world.simulationId, id, turnIncomes);
    const need = other ? resolveShortfall(other, NEED_TURNS) : 0;
    if (need > 0) needy.push({ id, name: world.stateNames.get(id) ?? `Drzava ${id}`, relation, need });
  }
  if (!needy.length) return { actions: [], skipped: [], notes: [`Nijedna drzava sa odnosom bar ${params.minRelation} nema manjak kasa.`] };
  // Jedna ponuda po primaocu (REQ-SW-674): zajmodavci idu redom, pa vide ponude koje su vec poslate u ovom potezu.
  const turn = Number(turnNumber ?? world.turnNumber) || 0;
  const goalBias = await loadStateGoalBias(world.simulationId, world.stateId);
  const { target, blocked } = pickCreditTarget({
    needy,
    lenderId: world.stateId,
    turnNumber: turn,
    offers: await listDecisionsByKindSince(world.simulationId, 'credit_offer', turn - CREDIT_REJECT_COOLDOWN_TURNS),
    openRequests: await listOpenDecisionsByKind(world.simulationId, 'credit_request'),
    goalBias
  });
  if (!target) {
    return { actions: [], skipped: blocked.map((entry) => `${entry.name}: ${entry.reason}.`), notes: ['Nema drzave kojoj sada ima smisla ponuditi kredit.'] };
  }
  const amount = Math.min(maxAmount, Math.max(roundDown(target.need), 1000));
  return {
    actions: [{ target, amount, reason: `Ponuda kredita ${eur(amount)} drzavi ${target.name} (odnos ${Math.round(target.relation)}, kamata ${params.interestPercent}%, ${params.installmentCount} rata)` }],
    skipped: [], notes: [`Visak spoljne kase: ${eur(surplus)}.`]
  };
}

async function executeLend({ simulationId, world, plan, params, report, turnNumber }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => withTransaction(() => createPendingDecision({
      simulationId, stateId: action.target.id, post: 'foreign', optionKey: 'foreign.consent', kind: 'credit_offer',
      payload: {
        borrowerId: action.target.id, borrowerName: action.target.name, lenderId: world.stateId, lenderName: world.stateName,
        amount: action.amount, interestPercent: params.interestPercent, installmentCount: params.installmentCount
      },
      summary: `${world.stateName} nudi kredit ${eur(action.amount)} uz kamatu ${params.interestPercent}% na ${params.installmentCount} rata.`,
      visibleTurn: turnNumber
    })));
  }
}

const FINANCE_CREDIT_HANDLERS = Object.freeze({
  'finance.borrow': { plan: planBorrow, execute: executeBorrow },
  'finance.lend': { plan: planLend, execute: executeLend }
});

export { FINANCE_CREDIT_HANDLERS };
