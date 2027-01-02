import { allocateLargestRemainder } from '../../economy/largestRemainder.js';
import { applyMinimumShares, resolveMinimumShares } from '../../economy/stateBudgetMinimumPolicy.js';
import { BUDGET_KEYS, STATE_BUDGET, resolveBudgetLabel } from '../../economy/stateBudgetPolicy.js';
import { describePriority, resolvePriorityAmount } from '../budgetPriorityFloor.js';
import { resolveProfileShift } from '../strategyProfiles.js';
import { allocateByValue } from './budgetValueAllocator.js';
import { amountWorth, describeBought, nextStep } from './offerCurve.js';
import { VALUE_RATES } from './valueRates.js';

// Budžet vlade iz ponuda ministara (REQ-SW-1526): koliko novca država ima za ciklus, šta od ponuda prihvata, koliko
// ostaje u rezervi (kasa Spoljne obaveze, UN i krediti) i koliko se iz rezerve vraća kasama kojima priliv nije dovoljan.
const RESERVE_KEY = STATE_BUDGET.FOREIGN;
const CONTRIBUTION_KEY = 'confederation_contribution';
const positive = (value) => Math.max(0, Number(value) || 0);
const sumOf = (values) => Object.values(values).reduce((sum, value) => sum + value, 0);
const eur = (value) => `${Math.round(value).toLocaleString('sr-RS')} EUR`;
const byKey = (read) => Object.fromEntries(BUDGET_KEYS.map((key) => [key, read(key)]));

// Procenti i prenosi: kasa dobija ono što joj fali do cilja; ostatak priliva je rezerva. movable = dio stanja koji se smije prenijeti.
function resolveCashFlow({ targets, balances, movable, incomeCycle, reserve }) {
  const needs = byKey((key) => Math.max(0, targets[key] + (key === RESERVE_KEY ? reserve : 0) - balances[key]));
  const total = sumOf(needs);
  const scale = total > incomeCycle && total > 0 ? incomeCycle / total : 1;
  const incoming = byKey((key) => needs[key] * scale + (key === RESERVE_KEY ? Math.max(0, incomeCycle - total) : 0));
  const spare = byKey((key) => Math.min(movable[key], Math.max(0, balances[key] - targets[key] - (key === RESERVE_KEY ? reserve : 0))));
  const gaps = byKey((key) => Math.max(0, needs[key] - incoming[key]));
  const transfers = [];
  BUDGET_KEYS.filter((key) => gaps[key] >= 1).sort((left, right) => gaps[right] - gaps[left]).forEach((to) => {
    BUDGET_KEYS.filter((from) => from !== to && spare[from] >= 1).sort((left, right) => spare[right] - spare[left]).forEach((from) => {
      const amount = Math.floor(Math.min(gaps[to], spare[from]));
      if (amount < 1) return;
      spare[from] -= amount;
      gaps[to] -= amount;
      transfers.push({ from, to, amount });
    });
  });
  // Novac koji ministar ne može korisno potrošiti ne stoji kod njega, nego se vraća u rezervu.
  BUDGET_KEYS.filter((from) => from !== RESERVE_KEY && spare[from] >= Math.max(1, incomeCycle / 100)).forEach((from) => {
    transfers.push({ from, to: RESERVE_KEY, amount: Math.floor(spare[from]) });
  });
  return { incoming, transfers };
}

// Kasa dobija bar procenat koji pokriva njene obaveze kroz cijeli ciklus, da zaokruživanje ne ostavi plate bez novca.
function resolveCycleMinimums({ mandatoryNext, balances, expectedIncome }, mandatory, incomeCycle) {
  const next = resolveMinimumShares({ mandatory: mandatoryNext, balances, expectedIncome });
  const cycle = resolveMinimumShares({ mandatory, balances, expectedIncome: incomeCycle });
  const both = byKey((key) => Math.max(next[key], cycle[key]));
  return sumOf(both) <= 100 ? both : next;
}

function lineReasons(line, offer) {
  const bought = describeBought(offer, line.approved).map(({ what, cost }) => `${what} ${eur(cost)}`);
  const next = nextStep(offer, line.approved);
  const rejected = next?.what && line.nextValue > 0
    ? [`odbijeno: ${next.what}, EUR bi vrijedio ${line.nextValue.toFixed(2)}`] : [];
  const trust = Math.abs(line.trust - 1) >= 0.05 ? [`ranije ponude ispunjene ${line.trust < 1 ? 'slabije' : 'bolje'} od obećanog (x${line.trust.toFixed(2)})`] : [];
  return [...bought, ...rejected, ...trust];
}

// input = { cycleTurns, expectedIncome, shares, balances, held?, mandatoryNext, profile, offers, trust?, shift?,
// kept?, priorities?, obligationReasons?, first? }.
// obligationItems (REQ-SW-1805): doprinos konfederaciji iz njih u računu rezerve broji se sa manjom težinom.
// held: dio stanja koji je već kod izvršilaca (budžeti vojski) i ne prenosi se; shift: savezna vlada uz manji doprinos članica.
// Vraća { shares, lines, transfers, amounts, reserve, reserveValue, capital, notes }.
// Obaveze prema kojima se mjeri rezerva (REQ-SW-1805); dostupan novac i sam doprinos ostaju puni.
function resolveReserveObligations(obligations, { obligationItems, cycleTurns }) {
  const contribution = (obligationItems ?? []).filter((item) => item.key === CONTRIBUTION_KEY)
    .reduce((sum, item) => sum + positive(item.amount), 0) * cycleTurns;
  return Math.max(0, obligations - contribution * (1 - VALUE_RATES.contributionReserveWeight));
}

function planValueBudget(input) {
  const incomeCycle = positive(input.expectedIncome) * input.cycleTurns;
  const mandatory = byKey((key) => positive(input.mandatoryNext[key]) * input.cycleTurns);
  const balances = byKey((key) => positive(input.balances[key]));
  const movable = byKey((key) => Math.max(0, balances[key] - positive(input.held?.[key])));
  const obligations = sumOf(mandatory);
  const available = Math.max(0, incomeCycle + sumOf(balances) - obligations);
  const trust = byKey((key) => input.trust?.[key] ?? 1);
  const shift = byKey((key) => resolveProfileShift(input.profile, key) * (input.shift?.[key] ?? 1));
  // Prvo ide novac koji je već kod vojski, kase čiji ministar nema mandat i namjenska štednja (prvi univerzitet).
  const priorities = byKey((key) => resolvePriorityAmount(input.priorities?.[key], available));
  const first = byKey((key) => positive(positive(input.held?.[key]) - mandatory[key]) + positive(input.kept?.[key]) + priorities[key].saved + priorities[key].added);
  const firstScale = Math.min(1, available / Math.max(1, sumOf(first)));
  const floors = byKey((key) => first[key] * firstScale);
  const result = allocateByValue({
    available, obligations: resolveReserveObligations(obligations, input), offers: input.offers, mandatory, incomeCycle, floors,
    weights: byKey((key) => shift[key] * trust[key]),
    previousShares: input.first ? null : input.shares
  });
  const targets = byKey((key) => mandatory[key] + result.amounts[key]);
  const { incoming, transfers } = resolveCashFlow({ targets, balances, movable, incomeCycle, reserve: result.reserve });
  const decided = incomeCycle > 0 ? allocateLargestRemainder(100, BUDGET_KEYS.map((key) => incoming[key])) : BUDGET_KEYS.map((key) => input.shares[key]);
  const minimums = resolveCycleMinimums(input, mandatory, incomeCycle);
  const { shares } = applyMinimumShares(Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, decided[index]])), minimums);
  const lines = BUDGET_KEYS.map((key) => {
    const approved = result.amounts[key];
    const requested = Math.max(approved, amountWorth(input.offers[key], 1));
    const line = {
      key, label: resolveBudgetLabel(key), mandatory: Math.max(0, mandatory[key] - balances[key]), desired: mandatory[key] + requested,
      fromBalance: Math.min(mandatory[key] + requested, balances[key]), approved, requested, trust: trust[key],
      value: result.gains[key], nextValue: result.next[key], weight: Math.round(shift[key] * trust[key] * 100) / 100,
      invests: result.next[key] > 0, priority: input.priorities?.[key] ?? null, currentShare: input.shares[key], share: shares[key]
    };
    return { ...line, reasons: [...(input.obligationReasons?.[key] ?? []), ...lineReasons(line, input.offers[key])] };
  });
  return {
    shares, lines, transfers, amounts: result.amounts, reserve: result.reserve, reserveValue: result.reserveValue, available,
    capital: resolveCapitalNeed(lines, input.offers),
    notes: describeDecision({ lines, result, incomeCycle, obligations, transfers, input, priorities })
  };
}

// Dobra ulaganja za koja nema novca: toliko država vrijedi pozajmiti (REQ-SW-1529).
function resolveCapitalNeed(lines, offers) {
  return lines.filter((line) => line.key !== STATE_BUDGET.MILITARY && line.key !== RESERVE_KEY)
    .reduce((sum, line) => sum + Math.max(0, amountWorth(offers[line.key], VALUE_RATES.creditWorth) - line.approved), 0);
}

function describeDecision({ lines, result, incomeCycle, obligations, transfers, input, priorities }) {
  const bought = lines.filter((line) => line.value > 0).sort((left, right) => right.value - left.value);
  return [
    `Za ${input.cycleTurns} poteza očekuje se ${eur(incomeCycle)}, a obaveze uzimaju ${eur(obligations)}.`,
    bought.length ? `Prihvaćene ponude po vrijednosti posljednjeg EUR: ${bought.map((line) => `${line.label} ${line.value.toFixed(2)}`).join(', ')}.`
      : 'Nijedna ponuda ne vrijedi više od rezerve.',
    `U rezervi ostaje ${eur(result.reserve)}; još jedan EUR u rezervi vrijedi ${result.reserveValue.toFixed(2)}.`,
    ...lines.filter((line) => line.priority).map((line) => describePriority(line.label, line.priority, priorities[line.key].added)),
    ...(transfers.length ? [`Prenos između kasa: ${transfers.map((move) => `${resolveBudgetLabel(move.from)} → ${resolveBudgetLabel(move.to)} ${eur(move.amount)}`).join('; ')}.`] : [])
  ];
}

export { RESERVE_KEY, planValueBudget, resolveCashFlow };
