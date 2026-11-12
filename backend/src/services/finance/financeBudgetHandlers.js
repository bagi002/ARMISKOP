import { pickEarlyRepayment, planPotTransfers } from '../../../../shared/government/index.js';
import { transferBetweenPots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { attempt } from '../general/generalReport.js';
import { repayDebtEarly } from '../stateFinance/earlyRepaymentService.js';
import { loadFinanceState } from './financeContext.js';

// Prognoza, hitni prenos i prijevremena otplata (REQ-SW-425, REQ-SW-426, REQ-SW-429).
const NO_BUDGET = { actions: [], skipped: ['Drzava nema podijeljen budzet.'], notes: [] };

async function planForecast(world) {
  const finance = await loadFinanceState(world.simulationId, world.stateId);
  if (!finance) return NO_BUDGET;
  const { income } = finance;
  return {
    actions: [],
    skipped: [],
    notes: [
      `Sadasnja prognoza priliva: ${eur(income.base)}; prognoza po trendu: ${eur(income.expectedIncome)} (koriste je budzet premijera i ministar odbrane).`,
      ...income.notes
    ]
  };
}

async function planTransfers(world, params) {
  const finance = await loadFinanceState(world.simulationId, world.stateId);
  if (!finance) return NO_BUDGET;
  const plan = planPotTransfers(finance, params);
  return { actions: plan.actions, skipped: [], notes: plan.actions.length || plan.notes.length ? plan.notes : ['Sve kase pokrivaju obaveze sledeceg poteza.'] };
}

async function executeTransfers({ world, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => withTransaction(() => transferBetweenPots(world.stateId, action.from, action.to, action.amount)));
  }
}

function listRepayableDebts(debts) {
  return [
    ...debts.creditsTaken.map((debt) => ({ ...debt, kind: 'state_credit', label: `kredit drzave ${debt.counterpartName}` })),
    ...debts.imf.map((debt) => ({ ...debt, kind: 'imf', label: 'MMF kredit' }))
  ].filter((debt) => debt.status === 'active' && debt.remainingAmount > 0)
    .map((debt) => ({ ...debt, remaining: debt.remainingAmount }));
}

async function planRepay(world, params) {
  const finance = await loadFinanceState(world.simulationId, world.stateId);
  if (!finance) return NO_BUDGET;
  const { pick, reason } = pickEarlyRepayment(listRepayableDebts(finance.debts), { balance: finance.foreignBalance, mandatory: finance.foreignMandatory }, params);
  if (!pick) return { actions: [], skipped: [], notes: [reason] };
  return {
    actions: [{ kind: pick.kind, id: pick.id, reason: `Otplacen ostatak: ${pick.label} ${eur(pick.remaining)} (kamata ${pick.interestPercent}%)` }],
    skipped: [],
    notes: []
  };
}

async function executeRepay({ simulationId, world, plan, report }) {
  for (const action of plan.actions) {
    await attempt(report, action.reason, () => withTransaction(() => repayDebtEarly(simulationId, world.stateId, action.kind, action.id)));
  }
}

const FINANCE_BUDGET_HANDLERS = Object.freeze({
  'finance.forecast': { plan: planForecast, execute: async () => {} },
  'finance.transfers': { plan: planTransfers, execute: executeTransfers },
  'finance.repay': { plan: planRepay, execute: executeRepay }
});

export { FINANCE_BUDGET_HANDLERS };
