import { BUDGET_KEYS } from '../../../shared/economy/stateBudgetPolicy.js';

// Nacrt raspodjele budžeta koju KF preporučuje (REQ-SW-1478): brzi izbori i razlog zašto se ne može poslati. Čiste funkcije.
const FOCUS_STEP = 10;
const sumOf = (shares) => BUDGET_KEYS.reduce((sum, key) => sum + (Number(shares?.[key]) || 0), 0);
const parseShare = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));

// Zaokružuje na cijele procente sa zbirom 100; ostatak ide kasama sa najvećim ostatkom.
function toWholeShares(raw) {
  const total = sumOf(raw);
  if (!total) return Object.fromEntries(BUDGET_KEYS.map((key) => [key, 100 / BUDGET_KEYS.length]));
  const exact = BUDGET_KEYS.map((key) => ({ key, value: ((Number(raw[key]) || 0) / total) * 100 }));
  const shares = Object.fromEntries(exact.map(({ key, value }) => [key, Math.floor(value)]));
  exact.sort((a, b) => (b.value % 1) - (a.value % 1)).slice(0, 100 - sumOf(shares)).forEach(({ key }) => { shares[key] += 1; });
  return shares;
}

const averageShares = (members) => toWholeShares(Object.fromEntries(BUDGET_KEYS.map((key) => [
  key, members.reduce((sum, member) => sum + (Number(member.shares?.[key]) || 0), 0)
])));

// „Više u fabrike“: izabrana kasa dobija 10 poena, a ostale ih daju srazmjerno svom udjelu, pa zbir ostaje 100.
function focusShares(shares, pot) {
  const whole = toWholeShares(shares);
  const next = Math.min(100, whole[pot] + FOCUS_STEP);
  const others = Object.fromEntries(BUDGET_KEYS.map((key) => [key, key === pot ? 0 : whole[key]]));
  const left = sumOf(others);
  if (!left) return whole;
  const scaled = Object.fromEntries(BUDGET_KEYS.map((key) => [key, key === pot ? next : (others[key] * (100 - next)) / left]));
  return toWholeShares(scaled);
}

function describeShareTotal(shares) {
  const total = sumOf(shares);
  if (total === 100) return { valid: true, text: 'Zbir 100%' };
  return { valid: false, text: total < 100 ? `Zbir ${total}%, rasporedi još ${100 - total}%` : `Zbir ${total}%, smanji za ${total - 100}%` };
}

// Zašto je „Pošalji“ zaključano; prazno kad se može poslati.
function describeDraftBlocker({ shares, pots }) {
  const total = describeShareTotal(shares);
  if (!total.valid) return `${total.text}.`;
  return pots.length ? '' : 'Označi bar jednu kasu koju republika preuzima od konfederacije.';
}

export { averageShares, describeDraftBlocker, describeShareTotal, focusShares, parseShare };
