import { resolveBudgetLabel } from '../../../../shared/economy/index.js';
import {
  IDLE_TRANSFER_KEYS, keepSpentFromPlan, planIdleInvestTransfers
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
// ide obrazovanju (REQ-SW-532). U ratu dio ide i Vojsci (REQ-SW-548).
async function redistributeIdleMinistryCash(stateId, ministry, plan, report, { simulationId = null } = {}) {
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
  const { actions, notes } = planIdleInvestTransfers({
    balances,
    mandatoryNext: {},
    labels,
    keepSpentByKey: { industry: keepSpentFromPlan(plan) },
    idleKeys: ['industry'],
    receiverWeights
  });
  for (const action of actions) {
    await transferBetweenPots(stateId, action.from, action.to, action.amount);
    report.notes = report.notes ?? [];
    report.notes.push(action.reason);
  }
  notes.forEach((note) => {
    report.notes = report.notes ?? [];
    report.notes.push(note);
  });
}

async function redistributeIdleIndustryCash(stateId, plan, report, options = {}) {
  return redistributeIdleMinistryCash(stateId, 'industry', plan, report, options);
}

export { redistributeIdleIndustryCash, redistributeIdleMinistryCash };
