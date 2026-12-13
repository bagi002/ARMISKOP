import { resolveBudgetLabel } from '../../../../shared/economy/index.js';
import {
  planStateBudget, resolveBudgetTrigger, resolveNextRegularTurn, resolveProfileLabel
} from '../../../../shared/government/index.js';
import { insertBudgetCycle, loadBudgetCycleState } from '../../repositories/premier/budgetCycleRepository.js';
import { loadStateStrategy, saveBudgetOverride } from '../../repositories/premier/strategyRepository.js';
import { saveBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { loadBudgetInput } from './budgetProposalService.js';
import { buildBudgetSignature } from './premierWorldService.js';

// Budzet vlade (REQ-SW-412..414): da li je ciklus na redu, predlozi i odluka; primjena upisuje procente odmah.
function describeLine(line) {
  const change = line.currentShare === line.share ? `ostaje ${line.share}%` : `${line.currentShare}% -> ${line.share}%`;
  const reasons = line.reasons.length ? `; ${line.reasons.join(', ')}` : '';
  return `${line.label}: ${change} (obavezno ${eur(line.mandatory)}, zeljeno ${eur(line.desired)}, tezina ${line.weight}${reasons})`;
}

function cycleNote(trigger, cycle, params, turnNumber) {
  if (trigger.due) {
    const lock = trigger.locked ? ' GM je zakljucao procente, pa je ovo samo predlog.' : '';
    return `Ciklus u ovom potezu (${trigger.trigger}).${lock}`;
  }
  return `Bez ciklusa do poteza ${resolveNextRegularTurn(cycle, params, turnNumber)} ili vanrednog okidaca.`;
}

async function planPremierBudget(world, params, turnNumber) {
  const strategy = await loadStateStrategy(world.stateId);
  const input = await loadBudgetInput(world, params.cycleTurns, strategy.profile);
  if (!input) return { actions: [], skipped: ['Drzava nema podijeljen budzet.'], notes: [] };
  const signature = buildBudgetSignature(world);
  const cycle = await loadBudgetCycleState(world.stateId);
  const trigger = resolveBudgetTrigger({
    cycle,
    signals: { signature, deficitPots: input.deficitPots.map(resolveBudgetLabel) },
    params,
    turnNumber,
    overrideUntil: strategy.overrideUntil
  });
  // Postepena promjena tek posle prvog budzeta vlade; prvi ciklus polazi od pocetnih procenata (REQ-SW-715).
  const plan = planStateBudget({ ...input, inertia: Boolean(cycle) });
  return {
    actions: plan.lines.map((line) => ({ kind: 'share', reason: describeLine(line) })),
    skipped: [],
    notes: [`Profil ${resolveProfileLabel(strategy.profile)}.`, ...plan.notes, cycleNote(trigger, cycle, params, turnNumber)],
    trigger, budgetPlan: plan, input, signature, profile: strategy.profile, overrideUntil: strategy.overrideUntil
  };
}

function summarizeProposals(plan) {
  return plan.budgetPlan.lines.map(({ key, label, mandatory, desired, weight, reasons, currentShare, share }) => ({
    key, label, mandatory, desired, weight, reasons, currentShare, share
  }));
}

async function executePremierBudget({ simulationId, stateId, plan, report, turnNumber }) {
  if (!plan.trigger?.due) return;
  await withTransaction(async () => {
    if (plan.trigger.apply) await saveBudgetShares(stateId, plan.budgetPlan.shares);
    if (plan.trigger.regular && plan.overrideUntil !== null) await saveBudgetOverride(stateId, null);
    await insertBudgetCycle({
      simulationId, stateId, turnNumber,
      trigger: plan.trigger.trigger, regular: plan.trigger.regular, applied: plan.trigger.apply, profile: plan.profile,
      forecast: { expectedIncome: plan.input.expectedIncome, cycleTurns: plan.input.cycleTurns },
      proposals: summarizeProposals(plan),
      decision: { shares: plan.budgetPlan.shares, previous: plan.input.shares, notes: plan.budgetPlan.notes },
      signature: plan.signature
    });
  });
  report.actions.push({ text: plan.trigger.apply ? `Budzet primijenjen (${plan.trigger.trigger}).` : `Predlog budzeta bez primjene (${plan.trigger.trigger}).` });
  plan.actions.forEach((action) => report.actions.push({ text: action.reason }));
}

export { executePremierBudget, planPremierBudget };
