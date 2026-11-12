import { allocateLargestRemainder } from '../economy/largestRemainder.js';
import { applyMinimumShares, resolveMinimumShares } from '../economy/stateBudgetMinimumPolicy.js';
import { BUDGET_KEYS, completeShares, resolveBudgetLabel } from '../economy/stateBudgetPolicy.js';
import { resolveProfileWeight } from './strategyProfiles.js';

// Budzet vlade (REQ-SW-413, REQ-SW-414): predlozi kasa za ciklus i odluka premijera o procentima.
const DESIRED_CAP_FACTOR = 3;
const DESIRED_FLOOR_SHARE = 0.25;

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

// input = { cycleTurns, expectedIncome, shares, balances, mandatoryNext: { [kasa]: iznos }, profile,
//   proposals: { [kasa]: { desired, reasons: [] } } }.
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
    weight: resolveProfileWeight(input.profile, key),
    reasons: input.proposals[key]?.reasons ?? [],
    currentShare: current[key],
    share: current[key]
  }));
  if (incomeCycle <= 0) return { shares: current, lines, notes: ['Nema ocekivanog priliva; procenti ostaju isti.'] };
  const mandatory = mandatoryPercents(needs, incomeCycle);
  const remaining = 100 - mandatory.reduce((sum, value) => sum + value, 0);
  const split = splitRemaining(remaining, lines.map((line) => line.desired * line.weight), BUDGET_KEYS.map((key) => current[key]));
  const parts = allocateLargestRemainder(100, BUDGET_KEYS.map((key, index) => mandatory[index] + split[index]));
  const decided = Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, parts[index]]));
  const minimums = resolveMinimumShares({ mandatory: input.mandatoryNext, balances: input.balances, expectedIncome: input.expectedIncome });
  const { shares } = applyMinimumShares(decided, minimums);
  lines.forEach((line) => { line.share = shares[line.key]; });
  const notes = [
    `Prognoza priliva za ${input.cycleTurns} poteza: ${Math.round(incomeCycle).toLocaleString('sr-RS')} EUR.`,
    `Obavezno pokriva ${100 - remaining}% priliva; ostatak ${remaining}% ide po zelji x tezini profila.`
  ];
  return { shares, lines, notes };
}

export { DESIRED_CAP_FACTOR, DESIRED_FLOOR_SHARE, planStateBudget, resolveCycleMandatory, resolveDesiredCap };
