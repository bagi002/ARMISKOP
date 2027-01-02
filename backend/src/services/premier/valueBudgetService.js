import { STATE_BUDGET, STATE_EXPENSE } from '../../../../shared/economy/index.js';
import { assessThreats, planValueBudget, resolveAid } from '../../../../shared/government/offers/index.js';
import { resolveUnassigned } from '../../repositories/armyBudget/armyBudgetLedgerRepository.js';
import { transferBetweenPots } from '../../repositories/simulationStateBudgetPotRepository.js';
import { loadMinistryContext } from '../government/ministryPlannerInput.js';
import { loadConfederationTerms } from './confederationBudgetAdjust.js';
import { loadMinisterOffers } from './offers/ministerOfferService.js';
import { loadNeighborReport } from './offers/neighborReportService.js';
import { buildPromises, loadMinisterTrust, saveClosedCycle } from './offers/offerOutcomeService.js';

// Budžet redovne vlade po vrijednosti ponuda (REQ-SW-1526): izvještaj o susjedima → ponude ministara → izbor premijera.
// Vojni novac koji je već raspoređen vojskama ostaje kod generala i ne prenosi se u druge kase.
async function loadHeldMoney(stateId, balances) {
  const military = Math.max(0, balances[STATE_BUDGET.MILITARY]);
  const free = Math.max(0, await resolveUnassigned(stateId, military));
  return { [STATE_BUDGET.MILITARY]: Math.max(0, military - free) };
}

const amountOf = (items, key) => items.filter((item) => item.key === key).reduce((sum, item) => sum + item.amount, 0);

// Snaga koju premijer odobrava: sadašnja i kupljena, a bez novih ulaganja ona koju vrijedi održavati dok bi isti novac
// drugdje donio koliko prva odbijena ponuda ili rezerva (REQ-SW-1532).
function approveStrength({ env, report, plan, military }) {
  if (military > 0) return env.own + military / report.pointPrice;
  const elsewhere = Math.max(plan.reserveValue, ...plan.lines.filter((line) => line.key !== STATE_BUDGET.MILITARY).map((line) => line.nextValue || 0));
  return report.keptStrength(elsewhere);
}

async function planRegularBudget(world, base, turnNumber) {
  const context = await loadMinistryContext(world.simulationId, 'education');
  const terms = await loadConfederationTerms(world, context, base.turnIncomes);
  const env = await loadNeighborReport(world, turnNumber);
  const report = await loadMinisterOffers({ world, env, context, ...base,
    armyUpkeep: amountOf(base.obligationItems, STATE_EXPENSE.ARMY_UPKEEP), salaries: amountOf(base.obligationItems, STATE_EXPENSE.SOLDIER_SALARY)
  });
  const memory = await loadMinisterTrust(world.stateId, base.previous, report.measures, turnNumber);
  const plan = planValueBudget({
    ...base, shares: base.baseShares, offers: report.offers, kept: report.kept, priorities: report.priorities,
    trust: memory.trust, shift: terms.shift, held: await loadHeldMoney(world.stateId, base.balances), first: !base.previous
  });
  const military = plan.amounts[STATE_BUDGET.MILITARY];
  const strength = approveStrength({ env, report, plan, military });
  return {
    input: { ...base, ...terms, situation: {} },
    plan: { ...plan, notes: [...threatNotes(env, report), ...strengthNotes(env.own, strength), ...plan.notes] },
    closed: memory.closed,
    decision: {
      approved: plan.amounts, reserve: plan.reserve, transfers: plan.transfers,
      promises: buildPromises(report.offers, plan.amounts, report.measures, memory.ministers, { previous: base.previous, turnNumber }),
      aid: resolveAid(report.offers[STATE_BUDGET.FOREIGN], plan.amounts[STATE_BUDGET.FOREIGN]),
      capital: plan.capital,
      defense: { strength, grows: military > 0, rivalId: report.goal?.id ?? null }
    }
  };
}

// Manja odobrena snaga od sadašnje: ministar odbrane je postiže reformom, a ne odmah.
function strengthNotes(own, strength) {
  if (strength >= own) return [];
  return [`Odbrana: od ${Math.round(own)} vojnih poena vrijedi održavati ${Math.round(strength)}; održavanje ostatka košta više od opasnosti koju smanjuje.`];
}

const percent = (value) => `${(value * 100).toFixed(1)}%`;

// Šta su ministri javili premijeru: najopasniji susjed, suparnik i tržište rada.
function threatNotes(env, report) {
  const { rows, risk } = assessThreats(env.neighbors, env.own + env.allied);
  const worst = [...rows].sort((left, right) => right.risk - left.risk)[0];
  const notes = worst
    ? [`Spoljni poslovi: najopasniji susjed je ${worst.name} (odnos ${Math.round(worst.relation)}, napad ${percent(worst.chance)} po potezu, poraz ${percent(worst.defeat)}); ukupan rizik ${percent(risk)} po potezu.`]
    : ['Spoljni poslovi: nema susjeda koji bi nas mogao napasti.'];
  if (report.goal && report.goal.rivalry > 0.5) {
    const aim = report.goal.target > report.goal.strength * 1.1 ? 'preteći' : 'stići';
    notes.push(`Odbrana: cilj je ${aim} državu ${report.goal.name} (${Math.round(report.goal.target)} vojnih poena, sada ${Math.round(env.own + env.allied)} sa saveznicima).`);
  }
  if (report.unemploymentPercent !== undefined) notes.push(`Industrija: nezaposlenost ${report.unemploymentPercent.toFixed(1)}%.`);
  return notes;
}

// Prenosi između kasa i zatvaranje prethodnog ciklusa; poziva se samo kad je budžet primijenjen.
async function applyRegularBudget({ simulationId, stateId, plan, turnNumber }) {
  for (const move of plan.decision.transfers) await transferBetweenPots(stateId, move.from, move.to, move.amount);
  await saveClosedCycle({ simulationId, stateId, turnNumber, closed: plan.closed });
}

export { applyRegularBudget, loadHeldMoney, planRegularBudget };
