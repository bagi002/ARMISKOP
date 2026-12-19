import { resolveBudgetLabel } from '../../../../shared/economy/index.js';
import { STATE_BUDGET } from '../../../../shared/economy/stateBudgetPolicy.js';
import {
  IDLE_TRANSFER_KEYS, keepSpentFromPlan, planIdleInvestTransfers, resolveInfrastructureExtraReserve,
  resolveInfrastructureIdleReceivers, resolveInfrastructureMinIdle
} from '../../../../shared/government/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import {
  loadPotBalances, transferBetweenPots
} from '../../repositories/simulationStateBudgetPotRepository.js';

async function stateIsAtWar(simulationId, stateId) {
  if (!simulationId) return false;
  const wars = await listActiveWarSides(simulationId);
  return wars.some((war) => war.sides.A.includes(stateId) || war.sides.B.includes(stateId));
}

// Samo industrija: pri zategnutom trzistu rada nema smisla siriti fabrike, pa zaglavljeni visak
// ide obrazovanju (REQ-SW-1121). U ratu dio ide i Vojsci (REQ-SW-548).
async function redistributeIdleMinistryCash(stateId, ministry, plan, report, options = {}) {
  const { simulationId = null } = options;
  if (ministry !== 'industry') return;
  if (!plan?.idleCash && !plan?.laborTight) return;
  const balances = await loadPotBalances(stateId);
  if (!balances) return;
  const atWar = await stateIsAtWar(simulationId, stateId);
  const rules = simulationId ? await findMemberRules(simulationId, stateId) : null;
  const armyDenied = rules && rules.armyAllowed === false;
  const labels = Object.fromEntries(IDLE_TRANSFER_KEYS.map((key) => [key, resolveBudgetLabel(key)]));
  // U miru: obrazovanje + infrastruktura; u ratu Vojska prima dio samo ako jos treba (REQ-SW-549).
  // Clanica bez prava na vojsku ne prima priliv u kasa Vojska.
  const receiverWeights = atWar && !armyDenied
    ? { military: 2, education: 1, infrastructure: 1 }
    : { education: 2, infrastructure: 1 };
  const result = planIdleInvestTransfers({
    balances,
    mandatoryNext: {},
    labels,
    keepSpentByKey: { industry: keepSpentFromPlan(plan) },
    idleKeys: ['industry'],
    receiverWeights
  });
  await applyTransfers(stateId, result, report, options.transfers);
}

// Izvrsava prenose, biljezi ih u izvjestaj i u turn-tracker (od -> ka), da se novac ne vrati u istom potezu.
async function applyTransfers(stateId, { actions, notes }, report, transfers = null) {
  for (const action of actions) {
    await transferBetweenPots(stateId, action.from, action.to, action.amount);
    transfers?.add(`${action.from}->${action.to}`);
    report.notes = report.notes ?? [];
    report.notes.push(action.reason);
  }
  notes.forEach((note) => {
    report.notes = report.notes ?? [];
    report.notes.push(note);
  });
}

// Neiskoriscen saldo Infrastrukture iznad rezerve (REQ-SW-749, Issue #19): Industriji pri visokoj nezaposlenosti
// kada joj fali novca, inace Obrazovanju. Kasa koja je u ovom potezu poslala novac Infrastrukturi ga ne prima nazad.
async function redistributeIdleInfrastructureCash(stateId, plan, report, {
  labor = null, industryPlan = null, educationActive = true, transfers = null
} = {}) {
  const balances = await loadPotBalances(stateId);
  if (!balances) return;
  const from = STATE_BUDGET.INFRASTRUCTURE;
  const blockedReceivers = IDLE_TRANSFER_KEYS.filter((key) => transfers?.has(`${key}->${from}`));
  const receiverWeights = resolveInfrastructureIdleReceivers({ labor, industryPlan, educationActive, blockedReceivers });
  if (!Object.keys(receiverWeights).length) return;
  const labels = Object.fromEntries(IDLE_TRANSFER_KEYS.map((key) => [key, resolveBudgetLabel(key)]));
  const result = planIdleInvestTransfers({
    balances,
    mandatoryNext: {},
    labels,
    keepSpentByKey: { [from]: keepSpentFromPlan(plan) },
    idleKeys: [from],
    receiverWeights,
    extraReserveByKey: { [from]: resolveInfrastructureExtraReserve(plan) },
    minAmountByKey: { [from]: resolveInfrastructureMinIdle(balances[from]) }
  });
  // Bez prenosa nema napomene: infrastruktura koja trosi svoju kasu je uobicajen slucaj.
  await applyTransfers(stateId, { actions: result.actions, notes: [] }, report, transfers);
}

async function redistributeIdleIndustryCash(stateId, plan, report, options = {}) {
  return redistributeIdleMinistryCash(stateId, 'industry', plan, report, options);
}

export { redistributeIdleIndustryCash, redistributeIdleInfrastructureCash, redistributeIdleMinistryCash };
