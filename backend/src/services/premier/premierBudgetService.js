import { applyBudgetUptake } from '../../../../shared/confederation/index.js';
import { resolveBudgetLabel } from '../../../../shared/economy/index.js';
import {
  applyNationBudget, resolveBudgetTrigger, resolveNextRegularTurn, resolveProfileLabel
} from '../../../../shared/government/index.js';
import { saveBudgetRequestUptake } from '../../repositories/confederation/budgetRequestRepository.js';
import { insertBudgetCycle, loadBudgetCycleState } from '../../repositories/premier/budgetCycleRepository.js';
import { loadStateStrategy, saveBudgetOverride } from '../../repositories/premier/strategyRepository.js';
import { saveBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { eur } from '../defense/defensePlanService.js';
import { findStateFlags } from '../../repositories/cabinet/cabinetLookupRepository.js';
import { sendConfederationBudgetRequests } from '../confederation/confederationBudgetRequestService.js';
import { loadNationGrowth } from '../nationality/nationGrowthService.js';
import { loadBudgetBase } from './budgetBaseService.js';
import { buildThreatSnapshot } from './offers/neighborReportService.js';
import { buildBudgetSignature } from './premierWorldService.js';
import { planSpecialBudget } from './specialBudgetService.js';
import { applyRegularBudget, loadHeldMoney, planRegularBudget } from './valueBudgetService.js';

// Budzet vlade (REQ-SW-412..414): da li je ciklus na redu, predlozi i odluka; primjena upisuje procente odmah.
function describeLine(line) {
  const change = line.currentShare === line.share ? `ostaje ${line.share}%` : `${line.currentShare}% -> ${line.share}%`;
  const reasons = line.reasons.length ? `; ${line.reasons.join(', ')}` : '';
  if (line.approved !== undefined) {
    const worth = line.value > 0 ? `, posljednji EUR vrijedi ${line.value.toFixed(2)}` : '';
    return `${line.label}: ${change} (obavezno ${eur(line.mandatory)}, traženo ${eur(line.requested)}, odobreno ${eur(line.approved)}${worth}${reasons})`;
  }
  return `${line.label}: ${change} (obavezno ${eur(line.mandatory)}, željeno ${eur(line.desired)}, težina ${line.weight}${reasons})`;
}

function cycleNote(trigger, cycle, params, turnNumber) {
  if (trigger.due) {
    const lock = trigger.locked ? ' GM je zaključao procente, pa je ovo samo predlog.' : '';
    return `Ciklus u ovom potezu (${trigger.trigger}).${lock}`;
  }
  return `Bez ciklusa do poteza ${resolveNextRegularTurn(cycle, params, turnNumber)} ili vanrednog okidača.`;
}

// preview: pregled uvijek računa raspodjelu, a potez samo kad je budžet na redu (ponude se ne računaju uzalud).
async function planPremierBudget(world, params, turnNumber, { preview = false } = {}) {
  const strategy = await loadStateStrategy(world.stateId);
  const base = await loadBudgetBase(world, params.cycleTurns, strategy.profile);
  if (!base) return { actions: [], skipped: ['Država nema podijeljen budžet.'], notes: [] };
  const signature = { ...buildBudgetSignature(world), threat: buildThreatSnapshot(world) };
  const cycle = await loadBudgetCycleState(world.stateId);
  const trigger = resolveBudgetTrigger({
    cycle,
    signals: { signature, deficitPots: base.deficitPots.map(resolveBudgetLabel) },
    params,
    turnNumber,
    overrideUntil: strategy.overrideUntil
  });
  if (!trigger.due && !preview) return { actions: [], skipped: [], notes: [cycleNote(trigger, cycle, params, turnNumber)], trigger };
  const { input, plan: own, decision, closed } = await planOwnBudget(world, base, turnNumber);
  // Republika se preporukom KF vodi koliko zeli i moze (REQ-SW-1498).
  const agreed = applyBudgetUptake(own, input.confederationRequest, input);
  // Dok svoja nacija nema vecinu, Infrastruktura dobija dio priliva civilnih kasa (REQ-SW-935).
  const nation = input.situation ? await loadNationGrowth(world.simulationId, world.stateId) : null;
  const shifted = applyNationBudget(agreed, nation, input);
  const plan = { ...shifted, lines: shifted.lines.map((line) => ({ ...line, currentShare: input.shares[line.key] ?? line.currentShare })) };
  return {
    actions: plan.lines.map((line) => ({ kind: 'share', reason: describeLine(line) })),
    skipped: [],
    notes: [`Profil ${resolveProfileLabel(strategy.profile)}.`, ...plan.notes, cycleNote(trigger, cycle, params, turnNumber)],
    trigger, budgetPlan: plan, input, signature, decision, closed, profile: strategy.profile, overrideUntil: strategy.overrideUntil
  };
}

// Redovna vlada bira po vrijednosti ponuda; egzil i ustanička vlada zadržavaju svoja pravila.
async function planOwnBudget(world, base, turnNumber) {
  if (!base.isExile && !base.isInsurgent) return planRegularBudget(world, base, turnNumber);
  const plan = planSpecialBudget({ ...base, held: await loadHeldMoney(world.stateId, base.balances) });
  return { input: { ...base, situation: null }, plan, decision: { transfers: plan.transfers }, closed: [] };
}

function summarizeProposals(plan) {
  return plan.budgetPlan.lines.map(({ key, label, mandatory, desired, weight, reasons, currentShare, share, requested, approved, value, trust }) => ({
    key, label, mandatory, desired, weight, reasons, currentShare, share, requested, approved, value, trust
  }));
}

async function executePremierBudget({ simulationId, stateId, plan, report, turnNumber }) {
  if (!plan.trigger?.due) return;
  await withTransaction(async () => {
    if (plan.trigger.apply) {
      await saveBudgetShares(stateId, plan.budgetPlan.shares);
      if (plan.decision) await applyRegularBudget({ simulationId, stateId, plan, turnNumber });
    }
    if (plan.trigger.regular && plan.overrideUntil !== null) await saveBudgetOverride(stateId, null);
    await insertBudgetCycle({
      simulationId, stateId, turnNumber,
      trigger: plan.trigger.trigger, regular: plan.trigger.regular, applied: plan.trigger.apply, profile: plan.profile,
      forecast: { expectedIncome: plan.input.expectedIncome, cycleTurns: plan.input.cycleTurns },
      proposals: summarizeProposals(plan),
      decision: { shares: plan.budgetPlan.shares, previous: plan.input.shares, notes: plan.budgetPlan.notes, nationShift: plan.budgetPlan.nationShift ?? null, ...plan.decision },
      signature: plan.signature
    });
    if (plan.trigger.apply && plan.budgetPlan.uptake) {
      await saveBudgetRequestUptake(plan.input.confederationRequest.id, { ...plan.budgetPlan.uptake, turn: turnNumber });
    }
  });
  report.actions.push({ text: plan.trigger.apply ? `Budžet primijenjen (${plan.trigger.trigger}).` : `Predlog budžeta bez primjene (${plan.trigger.trigger}).` });
  plan.actions.forEach((action) => report.actions.push({ text: action.reason }));
  if (plan.trigger.apply && plan.input.isConfederation) await sendBudgetRequests({ simulationId, stateId, plan, report, turnNumber });
}

// Premijer KF uz primijenjen budzet obavjestava republike o svojim smanjenjima i preporucuje im raspodjelu (REQ-SW-856, REQ-SW-879).
async function sendBudgetRequests({ simulationId, stateId, plan, report, turnNumber }) {
  const confederationName = (await findStateFlags(simulationId, stateId))?.name ?? `KF ${stateId}`;
  const texts = await withTransaction(() => sendConfederationBudgetRequests({
    simulationId, confederationId: stateId, confederationName, turnNumber, cycleTurns: plan.input.cycleTurns,
    funding: plan.input.confederationFunding ?? null
  }));
  texts.forEach((text) => report.actions.push({ text }));
}

export { executePremierBudget, planPremierBudget };
