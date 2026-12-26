import { detectCrisis, resolveCompanyStatus, resolveCreditMovement, resolveFreeCash, resolvePeriodInterest } from '../../companies/companyFinancePolicy.js';
import { resolveExportIncome } from '../../companies/coreCategoryPolicy.js';
import { recordLedger, updateCompany } from '../../repositories/simulationCompanyRepository.js';
import { resolveFixedCostsPerTurn } from '../companies/companyFinanceViews.js';

// Fiksni troskovi, dug, kredit i krizni rezim (REQ-SW-159): nema placanja preko negativnog novca.
async function payCost(context, company, state, entryType, amount, note) {
  const payable = Math.min(Math.max(0, amount), Math.max(0, state.cash));
  if (payable > 0) {
    await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType, amount: -payable, note });
    state.cash -= payable;
  }
  state.dueDebt += Math.max(0, amount) - payable;
}

// Kamata na stvarno koriscen kredit poteza: pocetno stanje + polovina povlacenja u potezu (REQ-SW-185).
function resolveTurnInterest(context, company) {
  const entries = (context.ledgerByCompany.get(company.id) ?? []).filter((entry) => entry.turn === context.timeline.turn);
  const drawn = entries.filter((entry) => entry.entryType === 'credit_draw').reduce((sum, entry) => sum + entry.total, 0);
  const repaid = entries.filter((entry) => entry.entryType === 'credit_repay').reduce((sum, entry) => sum - entry.total, 0);
  return resolvePeriodInterest({ openingDrawn: company.creditDrawn - drawn + repaid, drawnInTurn: drawn });
}

// Bez posla u glavnoj kategoriji mali izvoz i remont pokrivaju odrzavanje jedne linije (REQ-SW-1490).
async function earnExportIncome(context, company, state) {
  const amount = resolveExportIncome(company, context.lines);
  if (amount <= 0) return;
  await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'export', amount, note: 'Izvoz i remont: održavanje glavne linije' });
  state.cash += amount;
}

async function processCompanyCosts(context, company) {
  const fixed = resolveFixedCostsPerTurn(company, context);
  const state = { cash: company.cash, dueDebt: 0 };

  await earnExportIncome(context, company, state);

  await payCost(context, company, state, 'overdue_costs', company.dueDebt, 'Izmirenje zaostalih troškova');
  await payCost(context, company, state, 'maintenance', fixed.maintenance, 'Održavanje linija');
  await payCost(context, company, state, 'storage', fixed.storage, 'Skladištenje');
  await payCost(context, company, state, 'support', fixed.support, 'Podrška proizvoda');
  await payCost(context, company, state, 'interest', resolveTurnInterest(context, company), 'Kamata na kredit');

  let creditDrawn = company.creditDrawn;
  const movement = resolveCreditMovement({
    cash: state.cash, operatingReserve: fixed.total, drawn: creditDrawn,
    limit: context.policy.creditEnabled ? company.finance.creditLimit : 0, contractNeed: company.finance.contractReserve
  });
  if (movement.draw > 0) {
    await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'credit_draw', amount: movement.draw, note: 'Kredit za radni kapital' });
    state.cash += movement.draw;
    creditDrawn += movement.draw;
  } else if (movement.repay > 0) {
    await recordLedger({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, entryType: 'credit_repay', amount: -movement.repay, note: 'Otplata kredita' });
    state.cash -= movement.repay;
    creditDrawn -= movement.repay;
  }

  const freeCash = resolveFreeCash({ cash: state.cash, dueDebt: state.dueDebt, contractReserve: company.finance.contractReserve, operatingReserve: fixed.total, approvedUnpaid: 0 });
  const inCrisis = detectCrisis({ freeCash, cash: state.cash, operatingReserve: fixed.total, dueDebt: state.dueDebt });
  await updateCompany(company.id, {
    dueDebt: Number(state.dueDebt.toFixed(2)),
    creditDrawn: Number(Math.max(0, creditDrawn).toFixed(2)),
    status: resolveCompanyStatus({ inCrisis, freeCash, operatingReserve: fixed.total })
  });
}

export { processCompanyCosts };
