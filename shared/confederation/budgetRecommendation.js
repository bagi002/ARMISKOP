import { DEFAULT_BUDGET_SHARES, STATE_BUDGET_CATEGORIES, completeShares } from '../economy/stateBudgetPolicy.js';
import { CONFEDERATION_FUNDING, resolveFundingScales } from './confederationFundingPolicy.js';

// Budzetska preporuka KF republici (REQ-SW-879, Issue #351): KF samo obavjestava koliko smanjuje svoja ulaganja
// i preporucuje raspodjelu republickog budzeta po kasama. Nema prihvatanja ni odbijanja, ni posljedica na odnos.
const RECOMMENDATION_KEYS = Object.freeze(STATE_BUDGET_CATEGORIES.map((entry) => entry.key));
const CUT_POTS = Object.freeze(['infrastructure', 'industry', 'education']);
const MAX_RECOMMENDATION_NOTE = 280;

const POT_NAMES = Object.freeze({
  military: 'vojska',
  education: 'obrazovanje',
  industry: 'fabrike',
  infrastructure: 'infrastruktura',
  foreign: 'spoljne obaveze'
});

const round2 = (value) => Math.round(value * 100) / 100;

// { contributionPercent, delegated, cuts: [{ pot, percent }] }: za koliko % KF smanjuje svoja ulaganja po kasi
// (iz umanjenja zelje kase po REQ-SW-855). Vojsku KF zadrzava.
function resolveKfCuts(funding) {
  const delegated = round2(Math.max(0, Math.min(1, Number(funding?.delegated) || 0)));
  const contributionPercent = funding?.contributionPercent === undefined ? round2((1 - delegated) * 100) : Number(funding.contributionPercent);
  if (delegated < CONFEDERATION_FUNDING.minDelegated) return { contributionPercent, delegated, cuts: [] };
  const { desire } = resolveFundingScales(delegated);
  const cuts = CUT_POTS
    .map((pot) => ({ pot, percent: Math.round((1 - (desire[pot] ?? 1)) * 100) }))
    .filter((cut) => cut.percent > 0);
  return { contributionPercent, delegated, cuts };
}

// Cijeli procenti sa zbirom 100 (metoda najveceg ostatka).
function roundToHundred(values) {
  const total = RECOMMENDATION_KEYS.reduce((sum, key) => sum + values[key], 0);
  if (!(total > 0)) return null;
  const exact = RECOMMENDATION_KEYS.map((key) => ({ key, value: (values[key] / total) * 100 }));
  const result = Object.fromEntries(exact.map((entry) => [entry.key, Math.floor(entry.value)]));
  let rest = 100 - Object.values(result).reduce((sum, value) => sum + value, 0);
  [...exact]
    .sort((left, right) => (right.value - Math.floor(right.value)) - (left.value - Math.floor(left.value)))
    .forEach((entry) => {
      if (rest <= 0) return;
      result[entry.key] += 1;
      rest -= 1;
    });
  return result;
}

// Preporucena raspodjela: tekuca raspodjela x faktori preporuke, svedena na 100%. Kasa koju KF preporucuje
// polazi bar od podrazumijevanog procenta (republika sa 0% infrastrukture ipak dobija preporuku).
function resolveRecommendedShares(currentShares, factors, pots = []) {
  const base = completeShares(currentShares);
  const values = Object.fromEntries(RECOMMENDATION_KEYS.map((key) => {
    const start = pots.includes(key) ? Math.max(base[key], DEFAULT_BUDGET_SHARES[key]) : base[key];
    return [key, start * (Number(factors?.[key]) || 1)];
  }));
  return roundToHundred(values) ?? base;
}

// Faktori za AI premijera republike kad igrac KF rucno zada ciljne procente po kasama (REQ-SW-1344, #851).
function resolveTargetFactors(currentShares, targetShares) {
  const current = completeShares(currentShares);
  const target = completeShares(targetShares);
  const factors = {};
  RECOMMENDATION_KEYS.forEach((key) => {
    const diff = target[key] - current[key];
    if (diff > 0) factors[key] = round2(Math.min(2, 1 + diff / 40));
    else if (diff < 0) factors[key] = round2(Math.max(0.4, 1 + diff / 60));
    else factors[key] = 1;
  });
  return factors;
}

// Provjera i ciscenje kratke pismene smjernice KF republici (najvise 280 znakova, REQ-SW-1344).
function normalizeRecommendationNote(input) {
  if (input === undefined || input === null) return { note: '' };
  if (typeof input !== 'string') return { error: 'Smjernica mora biti tekst.' };
  const note = input.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (note.length > MAX_RECOMMENDATION_NOTE) {
    return { error: `Smjernica može imati najviše ${MAX_RECOMMENDATION_NOTE} znakova.` };
  }
  return { note };
}

// Redovi za prikaz: kasa, sada, preporuka, razlika.
function buildRecommendationRows(currentShares, recommendedShares) {
  const current = completeShares(currentShares);
  const recommended = completeShares(recommendedShares ?? currentShares);
  return RECOMMENDATION_KEYS.map((key) => ({
    key,
    name: POT_NAMES[key],
    current: current[key],
    recommended: recommended[key],
    delta: recommended[key] - current[key]
  }));
}

function describeKfCuts(kfCuts) {
  if (!kfCuts?.cuts?.length) return 'KF ne smanjuje svoja ulaganja.';
  const cuts = kfCuts.cuts.map((cut) => `${POT_NAMES[cut.pot]} -${cut.percent}%`).join(', ');
  return `KF smanjuje svoja ulaganja: ${cuts}; vojsku zadržava.`;
}

function describeRecommendedShares(currentShares, recommendedShares) {
  const changed = buildRecommendationRows(currentShares, recommendedShares).filter((row) => row.delta !== 0);
  if (!changed.length) return 'Raspodjela republike već odgovara preporuci KF.';
  return `KF preporučuje raspodjelu budžeta republike: ${changed.map((row) => `${row.name} ${row.current}% -> ${row.recommended}%`).join(', ')}.`;
}

// Citljiv tekst preporuke (izvjestaj premijera KF, istorija, odluka republike).
function describeBudgetRecommendation(payload) {
  const funding = payload.kfCuts?.contributionPercent === undefined ? '' : ` Članice daju KF ${payload.kfCuts.contributionPercent}% punog doprinosa.`;
  const education = payload.educationNote ? ` Obrazovanje: ${payload.educationNote}.` : '';
  const note = payload.note ? ` Smjernica KF: ${payload.note}.` : '';
  return `Preporuka KF ${payload.confederationName} republici ${payload.memberName} (republika daje ${payload.contributionPercent}% doprinosa).`
    + `${funding} ${describeKfCuts(payload.kfCuts)} ${describeRecommendedShares(payload.baselineShares ?? payload.currentShares, payload.recommendedShares)}`
    + `${education}${note} Važi do poteza ${payload.validUntilTurn}; samo preporuka, bez obaveze.`;
}

export {
  CUT_POTS, MAX_RECOMMENDATION_NOTE, POT_NAMES, RECOMMENDATION_KEYS, buildRecommendationRows,
  describeBudgetRecommendation, describeKfCuts, describeRecommendedShares, normalizeRecommendationNote,
  resolveKfCuts, resolveRecommendedShares, resolveTargetFactors, roundToHundred
};
