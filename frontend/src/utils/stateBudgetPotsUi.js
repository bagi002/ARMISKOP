const POT_META = Object.freeze({
  military: { color: '#e0705c', pays: 'Budzeti vojski: plate, odrzavanje, nabavka, kupovina i modernizacija; baze iz nerasporedjenog' },
  education: { color: '#5b9bd5', pays: 'Izgradnja, ulaganje i odrzavanje univerziteta' },
  industry: { color: '#e0a33a', pays: 'Izgradnja fabrika i ulaganje u njih' },
  infrastructure: { color: '#9a7fe0', pays: 'Ulaganje u infrastrukturu gradova' },
  foreign: { color: '#3fb6a8', pays: 'Rate MMF i kredita, UN porez, kazne i doprinosi, transferi, konfederacija, reparacije, danak' }
});

function resolvePotMeta(key) {
  return POT_META[key] ?? POT_META.foreign;
}

function sharesFromBudgets(budgets) {
  return Object.fromEntries((budgets?.categories ?? []).map((entry) => [entry.key, String(entry.share)]));
}

function parseShares(draft) {
  return Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, Number(value)]));
}

function sumShares(draft) {
  return Object.values(draft).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

function isDraftDirty(draft, categories) {
  return categories.some((entry) => Number(draft[entry.key]) !== entry.share);
}

// Upozorenja pre slanja: zbir mora biti 100, a procenat ispod minimuma backend ce podici.
function describeShareDraft(draft, categories) {
  const total = sumShares(draft);
  const belowMinimum = categories.filter((entry) => Number(draft[entry.key]) < entry.minimumShare);
  return {
    total,
    isValid: total === 100 && Object.values(draft).every((value) => Number.isInteger(Number(value)) && Number(value) >= 0),
    belowMinimum: belowMinimum.map((entry) => entry.label)
  };
}

// Razlika do 100% (manjak ili visak) dodaje se budzetu sa najvecim procentom, ako on to moze da primi.
function fillRemainder(draft) {
  const entries = Object.entries(draft);
  if (!entries.length) return draft;
  const [largest] = entries.reduce((best, entry) => ((Number(entry[1]) || 0) > (Number(best[1]) || 0) ? entry : best));
  const next = (Number(draft[largest]) || 0) + 100 - sumShares(draft);
  return next >= 0 && next <= 100 ? { ...draft, [largest]: String(next) } : draft;
}

function expectedInflow(expectedIncome, share) {
  return (Math.max(0, Number(expectedIncome) || 0) * (Number(share) || 0)) / 100;
}

// Pokrivenost obaveza sledeceg obracuna stanjem kase i procena stanja posle obracuna.
function resolvePotCoverage(entry, inflow) {
  const balance = Number(entry.balance) || 0;
  const mandatory = Number(entry.mandatory) || 0;
  const after = balance + inflow - mandatory;
  if (mandatory <= 0) return { mandatory, after, percent: null, tone: balance < 0 ? 'is-bad' : 'is-none', missing: 0 };
  const percent = Math.max(0, Math.min(100, Math.round((Math.max(0, balance) / mandatory) * 100)));
  const missing = Math.max(0, mandatory - Math.max(0, balance));
  return { mandatory, after, percent, missing, tone: missing <= 0 ? 'is-good' : after >= 0 ? 'is-warn' : 'is-bad' };
}

function summarizePots(budgets) {
  const categories = budgets?.categories ?? [];
  return {
    mandatory: categories.reduce((sum, entry) => sum + (Number(entry.mandatory) || 0), 0),
    negative: categories.filter((entry) => entry.balance < 0).map((entry) => entry.label),
    corrected: categories.filter((entry) => entry.minimumShare > 0).map((entry) => entry.label)
  };
}

function balanceSegments(categories) {
  const positive = categories.map((entry) => ({ ...entry, value: Math.max(0, Number(entry.balance) || 0) }));
  const total = positive.reduce((sum, entry) => sum + entry.value, 0);
  return positive.map((entry) => ({ key: entry.key, label: entry.label, percent: total > 0 ? (entry.value / total) * 100 : 0 }));
}

export {
  balanceSegments,
  describeShareDraft,
  expectedInflow,
  fillRemainder,
  isDraftDirty,
  parseShares,
  resolvePotCoverage,
  resolvePotMeta,
  sharesFromBudgets,
  sumShares,
  summarizePots
};
