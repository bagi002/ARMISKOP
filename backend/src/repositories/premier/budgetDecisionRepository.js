import { all, run } from '../../config/database.js';
import { cachedInPhase } from '../cache/phaseCache.js';
import { loadMandateOptionState } from '../government/mandateRepository.js';
import { loadLastAppliedBudgetCycle } from './budgetCycleRepository.js';

// Važeća odluka premijera za ostale ministre i generale (REQ-SW-1526): { cycleId, turnNumber, approved, reserve, aid,
// capital, defense }. null kad premijer nema mandat za budžet ili je posljednji budžet stariji od ove vlade; tada svi
// rade po dosadašnjim pravilima.
async function readBudgetDecision(stateId) {
  const [row] = await all('SELECT id FROM simulation_budget_cycles WHERE state_id = ? AND applied = 1 ORDER BY id DESC LIMIT 1;', [stateId]);
  if (!row || !(await loadMandateOptionState(stateId, 'premier.budget', 'premier')).enabled) return null;
  const cycle = await loadLastAppliedBudgetCycle(stateId);
  if (!cycle.decision.approved) return null;
  return { cycleId: cycle.id, turnNumber: cycle.turnNumber, ...cycle.decision };
}

function loadBudgetDecision(stateId) {
  return cachedInPhase(`budgetDecision:${stateId}`, () => readBudgetDecision(stateId));
}

// Odobrena pomoć se daje jednom po budžetu.
async function markAidPaid(cycleId, targetId) {
  const [row] = await all('SELECT decision_json FROM simulation_budget_cycles WHERE id = ?;', [cycleId]);
  const decision = JSON.parse(row.decision_json);
  decision.aid = (decision.aid ?? []).map((entry) => (entry.targetId === targetId ? { ...entry, paid: true } : entry));
  await run('UPDATE simulation_budget_cycles SET decision_json = ? WHERE id = ?;', [JSON.stringify(decision), cycleId]);
}

export { loadBudgetDecision, markAidPaid };
