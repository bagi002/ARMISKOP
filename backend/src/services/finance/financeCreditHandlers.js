import {
  CREDIT_REJECT_COOLDOWN_TURNS, pickCreditTarget,
  resolveBorrowAmount, resolveCreditInterest, resolveShortfall, resolveSurplus, roundDown
} from '../../../../shared/government/index.js';
import { findProposedImfLoanId, listUnMemberIds } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { loadMandateOptionState } from '../../repositories/government/mandateRepository.js';
import { listDecisionsByKindSince, listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listRegularStateIds } from '../../repositories/premier/premierWarRepository.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { createUnImfLoanRecord } from '../simulationUnService.js';
import { loadCapitalNeed } from './capitalNeedService.js';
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
    lenders.push({ id, name: world.stateNames.get(id) ?? `Država ${id}`, relation, interestPercent: resolveCreditInterest(relation) });
  }
  return lenders.sort((left, right) => left.interestPercent - right.interestPercent || left.id - right.id)[0] ?? null;
}

async function planBorrow(world, params) {
  const turnIncomes = await loadStateTurnIncomes(world.simulationId);
  const finance = await loadFinanceState(world.simulationId, world.stateId, turnIncomes);
  if (!finance) return { actions: [], skipped: ['Država nema podijeljen budžet.'], notes: [] };
  // Kredit pokriva manjak za obaveze, a bez manjka ulaganje koje vrijedi više od kredita (REQ-SW-1529).
  const missing = resolveShortfall(finance, params.coverTurns);
  const shortfall = missing > 0 ? missing : await loadCapitalNeed(world.stateId);
  if (shortfall <= 0) return { actions: [], skipped: [], notes: [`Kase pokrivaju obaveze za ${params.coverTurns} poteza.`] };
  const purpose = missing > 0 ? `Manjak kasa za ${params.coverTurns} poteza` : 'Isplativa ulaganja koja čekaju novac';
  if (openFor(await listOpenDecisionsByKind(world.simulationId, 'credit_request'), 'borrowerId', world.stateId)) {
    return { actions: [], skipped: ['Zahtjev za kredit već čeka odgovor.'], notes: [] };
  }
  const amount = resolveBorrowAmount({ shortfall, expectedIncome: finance.expectedIncome, debtService: finance.debtService }, params);
  if (amount <= 0) return { actions: [], skipped: [`Manjak ${eur(shortfall)}, ali rate bi prešle ${params.maxDebtServicePercent}% priliva.`], notes: [] };
  const lender = await findLender(world, amount, params, turnIncomes);
  if (lender) {
    return {
      actions: [{ type: 'request', lender, amount, reason: `Zahtjev za kredit ${eur(amount)} državi ${lender.name} (odnos ${Math.round(lender.relation)}, kamata ${lender.interestPercent}%, ${params.installmentCount} rata)` }],
      skipped: [], notes: [`${purpose}: ${eur(shortfall)}.`]
    };
  }
  // MMF daje samo za manjak obaveza, ne za ulaganja.
  if (missing <= 0) return { actions: [], skipped: [], notes: [`${purpose} (${eur(shortfall)}), ali nijedna država ne može dati kredit.`] };
  if (!params.useImf) return { actions: [], skipped: ['Nijedna država ne može dati kredit, a MMF nije uključen.'], notes: [] };
  if (await findProposedImfLoanId(world.simulationId, world.stateId)) return { actions: [], skipped: ['MMF predlog već čeka rezoluciju.'], notes: [] };
  // MMF kredit traze i dobijaju samo clanice UN (REQ-SW-719).
  if (!(await listUnMemberIds(world.simulationId)).has(world.stateId)) {
    return { actions: [], skipped: ['Nijedna država ne može dati kredit, a MMF kredit mogu tražiti samo članice UN.'], notes: [] };
  }
  return {
    actions: [{ type: 'imf', amount, reason: `Zahtjev za MMF kredit ${eur(amount)} (kamata ${params.imfInterestPercent}%, ${params.installmentCount} rata; čeka paket MMF kredita u UN)` }],
    skipped: [], notes: [`Nijedna država sa odnosom bar ${params.minRelation} nema višak za ${eur(amount)}.`]
  };
}

async function proposeImf(simulationId, world, action, params) {
  return createUnImfLoanRecord(simulationId, {
    proposerStateId: world.stateId, toStateId: world.stateId,
    principalAmount: action.amount, interestPercent: params.imfInterestPercent, installmentCount: params.installmentCount
  });
  // Rezoluciju ne pravi odmah: ministar spoljnih poslova clanice UN skuplja zahtjeve u paket (REQ-SW-719).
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
        summary: `${world.stateName} traži kredit ${eur(action.amount)} uz kamatu ${action.lender.interestPercent}% na ${params.installmentCount} rata.`,
        visibleTurn: turnNumber
      }));
    });
  }
}

// Koliko država može uzeti za ulaganja, a da joj rate ne pritisnu budžet.
async function resolveInvestmentLoan(finance, stateId) {
  const capital = await loadCapitalNeed(stateId);
  if (capital <= 0) return 0;
  const { params } = await loadMandateOptionState(stateId, 'finance.borrow', 'finance');
  return resolveBorrowAmount({ shortfall: capital, expectedIncome: finance.expectedIncome, debtService: finance.debtService }, params);
}

async function planLend(world, params, turnNumber) {
  const turnIncomes = await loadStateTurnIncomes(world.simulationId);
  const finance = await loadFinanceState(world.simulationId, world.stateId, turnIncomes);
  if (!finance) return { actions: [], skipped: ['Država nema podijeljen budžet.'], notes: [] };
  const surplus = resolveSurplus(finance.foreignBalance, finance.foreignMandatory, params.surplusTurns);
  const maxAmount = roundDown(surplus * params.maxLendPercent / 100);
  if (maxAmount <= 0) return { actions: [], skipped: [], notes: [`Spoljna kasa nema višak iznad obaveza za ${params.surplusTurns} poteza.`] };
  if (openFor(await listOpenDecisionsByKind(world.simulationId, 'credit_offer'), 'lenderId', world.stateId)) {
    return { actions: [], skipped: ['Ponuda kredita već čeka odgovor.'], notes: [] };
  }
  const needy = [];
  for (const id of await listCounterparts(world)) {
    const relation = world.relationOf(world.stateId, id);
    if (relation < params.minRelation) continue;
    const other = await loadFinanceState(world.simulationId, id, turnIncomes);
    const need = other ? resolveShortfall(other, NEED_TURNS) || await resolveInvestmentLoan(other, id) : 0;
    if (need > 0) needy.push({ id, name: world.stateNames.get(id) ?? `Država ${id}`, relation, need });
  }
  if (!needy.length) return { actions: [], skipped: [], notes: [`Nijedna država sa odnosom bar ${params.minRelation} ne traži novac.`] };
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
    return { actions: [], skipped: blocked.map((entry) => `${entry.name}: ${entry.reason}.`), notes: ['Nema države kojoj sada ima smisla ponuditi kredit.'] };
  }
  const amount = Math.min(maxAmount, Math.max(roundDown(target.need), 1000));
  return {
    actions: [{ target, amount, reason: `Ponuda kredita ${eur(amount)} državi ${target.name} (odnos ${Math.round(target.relation)}, kamata ${params.interestPercent}%, ${params.installmentCount} rata)` }],
    skipped: [], notes: [`Višak spoljne kase: ${eur(surplus)}.`]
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
