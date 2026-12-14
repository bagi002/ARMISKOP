import { allocateLargestRemainder } from '../economy/largestRemainder.js';
import { applyMinimumShares, resolveMinimumShares } from '../economy/stateBudgetMinimumPolicy.js';
import { BUDGET_KEYS, STATE_BUDGET, completeShares, resolveBudgetLabel } from '../economy/stateBudgetPolicy.js';
import { applyPriorityFloors, describePriority, withPriorityMinimums } from './budgetPriorityFloor.js';
import { resolveProfileWeight } from './strategyProfiles.js';

// Civilna ministarstva smiju primati priliv preko zelja; vojska i spoljni ne (REQ-SW-507, REQ-SW-549).
const CIVIL_INVEST_KEYS = Object.freeze(new Set([
  STATE_BUDGET.EDUCATION,
  STATE_BUDGET.INDUSTRY,
  STATE_BUDGET.INFRASTRUCTURE
]));

// Budzet vlade (REQ-SW-413, REQ-SW-414): predlozi kasa za ciklus i odluka premijera o procentima.
const DESIRED_CAP_FACTOR = 3;
const DESIRED_FLOOR_SHARE = 0.25;
// REQ-SW-715: visak kase umanjuje zelju samo upola (ostatak ministar trosi kroz vise ciklusa), ministar koji
// ne ulaze visak ipak dobija dio viska priliva, a odluka zadrzava dio prethodnog procenta (inercija).
const BALANCE_CREDIT = 0.5;
const NON_INVEST_FACTOR = 0.35;
const SHARE_INERTIA = 0.3;

function money(value) {
  return Math.max(0, Number(value) || 0);
}

// Obavezno za ciklus: obaveze sledeceg obracuna puta duzina ciklusa, umanjeno za stanje kase.
function resolveCycleMandatory(mandatoryNext, balance, cycleTurns) {
  return Math.max(0, money(mandatoryNext) * cycleTurns - money(balance));
}

// Zelja je najvise 3x veca od veceg od obaveznog i sadasnjeg priliva kase za ciklus,
// a bar DESIRED_FLOOR_SHARE ukupnog priliva ciklusa da kasa sa 0% moze da poraste (REQ-SW-463).
function resolveDesiredCap(mandatoryCycle, currentIncomeCycle, totalIncomeCycle = 0) {
  const scaled = DESIRED_CAP_FACTOR * Math.max(money(mandatoryCycle), money(currentIncomeCycle));
  return Math.max(scaled, money(totalIncomeCycle) * DESIRED_FLOOR_SHARE);
}

// Visak kase iznad obaveza ciklusa (REQ-SW-506): zelja koju vec pokriva stanje kase ne trazi nov priliv.
// Namjenska rezerva (priority) nije slobodan visak: njena zelja je vec samo ono sto fali (REQ-SW-758).
function resolveBalanceSurplus(input, key) {
  if (input.proposals[key]?.priority) return 0;
  return Math.max(0, money(input.balances[key]) - money(input.mandatoryNext[key]) * input.cycleTurns) * BALANCE_CREDIT;
}

function mandatoryPercents(needs, incomeCycle) {
  const raw = BUDGET_KEYS.map((key) => (needs[key] > 0 ? Math.min(100, Math.ceil((needs[key] / incomeCycle) * 100)) : 0));
  const total = raw.reduce((sum, value) => sum + value, 0);
  return total <= 100 ? raw : allocateLargestRemainder(100, raw);
}

function splitRemaining(remaining, weighted, current) {
  const total = weighted.reduce((sum, value) => sum + value, 0);
  const basis = total > 0 ? weighted : current;
  const basisTotal = basis.reduce((sum, value) => sum + value, 0);
  return basis.map((value) => (basisTotal > 0 ? (remaining * value) / basisTotal : remaining / basis.length));
}

// Visak priliva (REQ-SW-715): civilna ministarstva koja nesto traze dijele ga po tezini; ministar koji ne ulaze
// visak dobija NON_INVEST_FACTOR svoje tezine (ne nulu), pa jedno ministarstvo ne guta cijeli visak.
// Vojska prima visak samo kada ga ulaze (rat / separatizam), spoljni nikad.
// Kada zelje premasuju priliv (REQ-SW-715): svaka kasa dobija dio po tezini, ali najvise svoju neto zelju;
// visak iznad zelje se dijeli ostalima (water-filling). Velika zelja jednog ministra ne guta cijeli budzet.
function fillByWeight(remaining, netPercents, lines, current) {
  const split = netPercents.map(() => 0);
  let open = netPercents.map((value, index) => (value > 0 && lines[index].weight > 0 ? index : -1)).filter((index) => index >= 0);
  if (!open.length) return splitRemaining(remaining, netPercents, current);
  let left = remaining;
  for (let round = 0; round < BUDGET_KEYS.length && left > 1e-9 && open.length; round += 1) {
    const totalWeight = open.reduce((sum, index) => sum + lines[index].weight, 0);
    const capped = [];
    const portion = left;
    open.forEach((index) => {
      const give = Math.min((portion * lines[index].weight) / totalWeight, netPercents[index] - split[index]);
      split[index] += give;
      left -= give;
      if (netPercents[index] - split[index] <= 1e-9) capped.push(index);
    });
    if (!capped.length) break;
    open = open.filter((index) => !capped.includes(index));
  }
  return split;
}

function resolveInvestWeights(lines) {
  const investing = lines.map((line) => {
    if (line.invests) return line.weight;
    return CIVIL_INVEST_KEYS.has(line.key) && line.desired > 0 ? line.weight * NON_INVEST_FACTOR : 0;
  });
  if (lines.some((line) => line.invests)) return { weights: investing, fallback: false };
  // Niko ne ulaze visak: ipak ne ostavljaj priliv Vojsci/Spoljnim — idi civilnim po tezini profila.
  return {
    weights: lines.map((line) => (CIVIL_INVEST_KEYS.has(line.key) ? Math.max(line.weight, 0.01) : 0)),
    fallback: true
  };
}

// Kasa dobija svoju neto zelju (zeljeno - visak kase); priliv preko svih zelja ide samo kasama ciji ministar
// ulaze visak (invests), po tezini profila (REQ-SW-507). Bez investora → civilna ministarstva (REQ-SW-549).
// Vojska i spoljni nikad ne dobijaju priliv preko zelja. Kada zelje premasuju priliv, dijeli se srazmjerno.
function splitByNeed(remaining, lines, incomeCycle, current) {
  const net = lines.map((line) => Math.max(0, line.desired - line.fromBalance));
  const netPercents = net.map((value) => (value / incomeCycle) * 100);
  const wanted = netPercents.reduce((sum, value) => sum + value, 0);
  if (wanted >= remaining) {
    return { split: fillByWeight(remaining, netPercents, lines, current), leftover: 0, investFallback: false };
  }
  const { weights: investing, fallback } = resolveInvestWeights(lines);
  const investTotal = investing.reduce((sum, value) => sum + value, 0);
  const leftover = remaining - wanted;
  if (investTotal <= 0) {
    return { split: netPercents, leftover, investFallback: false };
  }
  return {
    split: netPercents.map((percent, index) => percent + (leftover * investing[index]) / investTotal),
    leftover,
    investFallback: fallback
  };
}

// Inercija (REQ-SW-715): novi procenat zadrzava SHARE_INERTIA prethodnog; kasa bez zelje i obaveza pada odmah,
// a obavezno nikad ne pada ispod potrebnog.
function applyInertia(decided, current, lines, mandatory) {
  const blended = BUDGET_KEYS.map((key, index) => {
    const line = lines[index];
    if (line.desired <= 0 && line.mandatory <= 0) return decided[key];
    return Math.max(mandatory[index], decided[key] * (1 - SHARE_INERTIA) + current[key] * SHARE_INERTIA);
  });
  const parts = allocateLargestRemainder(100, blended);
  return Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, parts[index]]));
}

// input = { cycleTurns, expectedIncome, shares, balances, mandatoryNext: { [kasa]: iznos }, profile,
//   proposals: { [kasa]: { desired, reasons: [], priority? } }, situation?: { factors, reasons }, inertia?: bool }.
// Tezina kase = tezina profila x situacioni faktor (REQ-SW-715).
// Vraca { shares, lines, notes }; lines nose obavezno, zeljeno, tezinu, stari i novi procenat po kasi.
function planStateBudget(input) {
  const current = completeShares(input.shares);
  const incomeCycle = money(input.expectedIncome) * input.cycleTurns;
  const needs = Object.fromEntries(BUDGET_KEYS.map((key) => [
    key, resolveCycleMandatory(input.mandatoryNext[key], input.balances[key], input.cycleTurns)
  ]));
  const lines = BUDGET_KEYS.map((key) => ({
    key,
    label: resolveBudgetLabel(key),
    mandatory: needs[key],
    desired: money(input.proposals[key]?.desired),
    fromBalance: Math.min(money(input.proposals[key]?.desired), resolveBalanceSurplus(input, key)),
    weight: Math.round(resolveProfileWeight(input.profile, key) * (input.situation?.factors?.[key] ?? 1) * 100) / 100,
    invests: Boolean(input.proposals[key]?.invests),
    reasons: input.proposals[key]?.reasons ?? [],
    priority: input.proposals[key]?.priority ?? null,
    currentShare: current[key],
    share: current[key]
  }));
  if (incomeCycle <= 0) {
    const waiting = lines.filter((line) => line.priority).map((line) => describePriority(line, 0, 'nema priliva'));
    return { shares: current, lines, notes: ['Nema ocekivanog priliva; procenti ostaju isti.', ...waiting] };
  }
  const mandatory = mandatoryPercents(needs, incomeCycle);
  const remaining = 100 - mandatory.reduce((sum, value) => sum + value, 0);
  const { split, leftover, investFallback, floors, priorityNotes } = applyPriorityFloors(
    splitByNeed, remaining, lines, incomeCycle, BUDGET_KEYS.map((key) => current[key])
  );
  const parts = allocateLargestRemainder(100, BUDGET_KEYS.map((key, index) => mandatory[index] + split[index]));
  const target = Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, parts[index]]));
  const decided = input.inertia ? applyInertia(target, current, lines, mandatory) : target;
  const minimums = resolveMinimumShares({ mandatory: input.mandatoryNext, balances: input.balances, expectedIncome: input.expectedIncome });
  const { shares } = applyMinimumShares(decided, withPriorityMinimums(minimums, lines, mandatory, floors));
  lines.forEach((line) => { line.share = shares[line.key]; });
  const notes = [
    `Prognoza priliva za ${input.cycleTurns} poteza: ${Math.round(incomeCycle).toLocaleString('sr-RS')} EUR.`,
    `Obavezno pokriva ${100 - remaining}% priliva; ostatak ${remaining}% ide po zelji x tezini profila i situacije.`,
    ...(input.situation?.reasons ?? []).map((reason) => `Situacija: ${reason}.`),
    ...priorityNotes,
    ...(input.inertia ? [`Postepena promjena: zadrzava se ${Math.round(SHARE_INERTIA * 100)}% prethodnog procenta.`] : [])
  ];
  const covered = lines.filter((line) => line.fromBalance > 0);
  if (covered.length > 0) {
    notes.push(`Zelju vec pokriva visak u kasi: ${covered.map((line) => `${line.label} ${Math.round(line.fromBalance).toLocaleString('sr-RS')} EUR`).join(', ')}.`);
  }
  if (leftover > 0) {
    const names = (investFallback
      ? lines.filter((line) => CIVIL_INVEST_KEYS.has(line.key))
      : lines.filter((line) => line.invests)
    ).map((line) => line.label).join(', ');
    const helpers = investFallback ? '' : lines
      .filter((line) => !line.invests && CIVIL_INVEST_KEYS.has(line.key) && line.desired > 0).map((line) => line.label).join(', ');
    notes.push(investFallback
      ? `Priliv preko svih zelja (${Math.round(leftover)}%) ide civilnim ministarstvima (nema ulagaca viska): ${names}.`
      : `Priliv preko svih zelja (${Math.round(leftover)}%) ide ministarstvima koja ga ulazu: ${names}${helpers ? `; manji dio i: ${helpers}` : ''}.`);
  }
  return { shares, lines, notes };
}

export {
  BALANCE_CREDIT, DESIRED_CAP_FACTOR, DESIRED_FLOOR_SHARE, NON_INVEST_FACTOR, SHARE_INERTIA, planStateBudget, resolveCycleMandatory, resolveDesiredCap
};
