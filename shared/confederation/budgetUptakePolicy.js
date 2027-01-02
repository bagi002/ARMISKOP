import { allocateLargestRemainder } from '../economy/largestRemainder.js';
import { resolveMinimumShares } from '../economy/stateBudgetMinimumPolicy.js';
import { BUDGET_KEYS, STATE_BUDGET, completeShares } from '../economy/stateBudgetPolicy.js';
import { POT_NAMES, resolveRecommendedShares } from './budgetRecommendation.js';
import { DEFAULT_REQUEST_POTS } from './budgetRequestPots.js';
import { separatismScore } from './memberLeveragePolicy.js';

// Koliko AI vlada republike prati preporuku KF (REQ-SW-1498, Issue #1120): koliko zeli (stav i odnos prema KF) i
// koliko moze (obaveze, rat, kase koje vec imaju dovoljno novca). Smije je i potpuno odbiti; nema posljedica na odnos.
const BUDGET_UPTAKE = Object.freeze({
  loyaltyWeight: 0.7,
  relationWeight: 0.3,
  // Ispod ove volje republika ne prati nista, iznad gornje prati sve sto moze.
  refuseBelow: 0.25,
  fullFrom: 0.8
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Volja 0-100 %: odanost KF (obrnuto od separatizma) i odnos republike i KF (-100..100).
function resolveUptakeWill({ stance, relation = 0 } = {}) {
  const friendly = (clamp(Number(relation) || 0, -100, 100) + 100) / 200;
  const raw = BUDGET_UPTAKE.loyaltyWeight * (1 - separatismScore(stance ?? {})) + BUDGET_UPTAKE.relationWeight * friendly;
  return Math.round(clamp((raw - BUDGET_UPTAKE.refuseBelow) / (BUDGET_UPTAKE.fullFrom - BUDGET_UPTAKE.refuseBelow), 0, 1) * 100);
}

// Kasa prima novac dok ga njen ministar ima gdje uloziti; inace najvise do svoje zelje.
function raiseLimit(line, incomeCycle) {
  if (line.invests) return 100;
  return Math.max(0, Math.floor((Math.max(0, line.desired - line.fromBalance) / incomeCycle) * 100) - line.share);
}

// Kasa ne ide ispod svojih obaveza, namjenska rezerva se ne dira, a drzava u ratu ne smanjuje Vojsku.
function cutLimit(line, floor, atWar) {
  if (line.priority || (atWar && line.key === STATE_BUDGET.MILITARY)) return 0;
  return Math.max(0, line.share - floor);
}

const capitalize = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const listNames = (entries) => entries.map((entry) => capitalize(POT_NAMES[entry.key])).join(', ');

// Sta vladu sprjecava da prati preporuku koliko zeli.
function uptakeLimits({ will, raises, cuts, moved, wished, atWar }) {
  if (will <= 0) return [];
  const limits = [];
  const full = raises.filter((entry) => entry.limit <= 0);
  if (full.length) limits.push(`već imaju dovoljno novca: ${listNames(full)}`);
  if (atWar && cuts.some((entry) => entry.key === STATE_BUDGET.MILITARY)) limits.push('u ratu se Vojska ne smanjuje');
  const bound = cuts.filter((entry) => entry.limit < (entry.gap * will) / 100 && !(atWar && entry.key === STATE_BUDGET.MILITARY));
  if (moved < wished && bound.length) limits.push(`zbog obaveza se ne mogu smanjiti: ${listNames(bound)}`);
  return limits;
}

// Pomjera raspodjelu vlade ka preporuci za onaj dio koji zeli i moze. plan = rezultat planValueBudget;
// request = { payload, will, atWar }. Vraca plan sa uptake = { will, moved, wanted, limits } (moved i wanted su procentni poeni).
function applyBudgetUptake(plan, request, { expectedIncome = 0, cycleTurns = 1, mandatoryNext = {}, balances = {} } = {}) {
  const incomeCycle = Math.max(0, Number(expectedIncome) || 0) * cycleTurns;
  if (!request || incomeCycle <= 0) return plan;
  const { payload, will, atWar = false } = request;
  const target = completeShares(payload.recommendedShares ?? resolveRecommendedShares(plan.shares, payload.factors, payload.pots ?? DEFAULT_REQUEST_POTS));
  const asked = payload.customShares ? BUDGET_KEYS : payload.pots ?? DEFAULT_REQUEST_POTS;
  const minimums = resolveMinimumShares({ mandatory: mandatoryNext, balances, expectedIncome });
  const floorOf = (line) => Math.max(minimums[line.key], Math.ceil((line.mandatory / incomeCycle) * 100));
  const raises = plan.lines.filter((line) => asked.includes(line.key) && target[line.key] > line.share)
    .map((line) => ({ key: line.key, gap: target[line.key] - line.share, limit: raiseLimit(line, incomeCycle) }));
  const cuts = plan.lines.filter((line) => target[line.key] < line.share)
    .map((line) => ({ key: line.key, gap: line.share - target[line.key], limit: cutLimit(line, floorOf(line), atWar) }));
  const wanted = raises.reduce((sum, entry) => sum + entry.gap, 0);
  if (wanted <= 0) return plan;
  const part = (entry) => Math.min((entry.gap * will) / 100, entry.limit);
  const sum = (entries) => entries.reduce((total, entry) => total + part(entry), 0);
  const wished = Math.floor(sum(raises) + 1e-9);
  const moved = Math.min(wished, Math.floor(sum(cuts) + 1e-9));
  const uptake = { will, moved, wanted, limits: uptakeLimits({ will, raises, cuts, moved, wished, atWar }) };
  const shares = { ...plan.shares };
  allocateLargestRemainder(moved, raises.map(part)).forEach((points, index) => { shares[raises[index].key] += points; });
  allocateLargestRemainder(moved, cuts.map(part)).forEach((points, index) => { shares[cuts[index].key] -= points; });
  const lines = plan.lines.map((line) => (shares[line.key] === line.share ? line : {
    ...line, share: shares[line.key], reasons: [`preporuka KF ${payload.confederationName}: ${shares[line.key] > line.share ? '+' : '−'}${
      Math.abs(shares[line.key] - line.share)}% priliva`, ...line.reasons]
  }));
  return { ...plan, shares, lines, notes: [...plan.notes, `${describeUptake(uptake, payload.confederationName)}.`], uptake };
}

// Jedna recenica za izvjestaj premijera i za ekrane: koliko vlada zeli da prati preporuku i sta je ogranicava.
function describeUptake(uptake, confederationName = '') {
  const name = `KF ${confederationName}`.trim();
  if (uptake.will <= 0) {
    return `Vlada ne želi da se vodi preporukom ${name} (stav i odnos prema KF); poklapa se samo ono što joj i inače odgovara`;
  }
  const limits = uptake.limits.length ? `; ${uptake.limits.join('; ')}` : '';
  return `Vlada želi da prati ${uptake.will}% preporuke ${name} (stav i odnos prema KF)${limits}`;
}

export { BUDGET_UPTAKE, applyBudgetUptake, describeUptake, resolveUptakeWill };
