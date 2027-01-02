// Ponuda ministra (REQ-SW-1521): koliko vrijedi svaki iznos koji traži za jedan ciklus. offer = { spend: [0, ..],
// value: [0, ..], steps: [{ cost, value, what }] }; korak i vodi od spend[i] do spend[i + 1]. Sve je u EUR.
const EMPTY_OFFER = Object.freeze({ spend: Object.freeze([0]), value: Object.freeze([0]), steps: Object.freeze([]) });

function buildOffer(steps) {
  const offer = { spend: [0], value: [0], steps: [] };
  steps.forEach((step) => {
    offer.spend.push(offer.spend.at(-1) + step.cost);
    offer.value.push(offer.value.at(-1) + step.value);
    offer.steps.push(step);
  });
  return offer;
}

// Projekti od najkorisnijeg po EUR do najmanje korisnog, dok ne premaše sav novac koji država može imati.
function offerFromProjects(projects, budget) {
  const sorted = projects.filter((project) => project.cost > 0 && project.value > 0)
    .sort((left, right) => right.value / right.cost - left.value / left.cost);
  const kept = [];
  let total = 0;
  for (const project of sorted) {
    kept.push(project);
    total += project.cost;
    if (total > budget) break;
  }
  return buildOffer(kept);
}

// Ponuda iz funkcije vrijednosti (odbrana, obrazovanje, spoljni poslovi) na jednakim koracima do budžeta.
function offerFromFunction(valueOf, budget, { points = 40, what = () => '' } = {}) {
  if (!(budget > 0)) return EMPTY_OFFER;
  const base = valueOf(0);
  let previous = 0;
  return buildOffer(Array.from({ length: points }, (_, index) => {
    const spend = (budget * (index + 1)) / points;
    const total = Math.max(previous, valueOf(spend) - base);
    const step = { cost: budget / points, value: total - previous, what: what(spend) };
    previous = total;
    return step;
  }));
}

function valueAt({ spend, value }, amount) {
  if (amount <= 0) return 0;
  const index = spend.findIndex((entry) => amount <= entry);
  if (index < 0) return value.at(-1);
  const from = index - 1;
  return value[from] + ((value[index] - value[from]) * (amount - spend[from])) / (spend[index] - spend[from]);
}

// Najbolji prosječan povrat od ovog iznosa do nekog većeg: projekat koji vrijedi tek u cjelini nije zanemaren.
function bestReturn(offer, amount) {
  const base = valueAt(offer, amount);
  let best = 0;
  offer.spend.forEach((spend, index) => {
    if (spend > amount + 1e-6) best = Math.max(best, (offer.value[index] - base) / (spend - amount));
  });
  return best;
}

// Ponuda bez prvih projekata koje već plaća neko drugi (savezni ministar ne nudi ono što su republike već prihvatile).
function skipSpent(offer, amount) {
  let left = Math.max(0, amount);
  const rest = [];
  offer.steps.forEach((step) => {
    const paid = Math.min(step.cost, left);
    left -= paid;
    const part = 1 - paid / step.cost;
    if (part > 1e-6) rest.push({ ...step, cost: step.cost * part, value: step.value * part, gain: (step.gain ?? 0) * part, research: (step.research ?? 0) * part });
  });
  return buildOffer(rest);
}

// Šta bi bilo sljedeće kupljeno poslije ovog iznosa.
function nextStep(offer, amount) {
  const index = offer.spend.findIndex((spend) => spend > amount + 1e-6);
  return index > 0 ? offer.steps[index - 1] : null;
}

// Koliko ministar traži: sve što po EUR vrijedi bar toliko koliko je zadato.
function amountWorth(offer, perEuro) {
  let amount = 0;
  while (true) {
    const next = offer.spend.find((spend) => spend > amount + 1e-6);
    if (next === undefined || bestReturn(offer, amount) < perEuro) return amount;
    amount = next;
  }
}

// Glavne stavke kupljene do ovog iznosa, zbirno po opisu.
function describeBought(offer, amount, limit = 3) {
  const totals = new Map();
  offer.steps.forEach((step, index) => {
    const paid = Math.min(step.cost, Math.max(0, amount - offer.spend[index]));
    if (paid > 0 && step.what) totals.set(step.what, (totals.get(step.what) ?? 0) + paid);
  });
  return [...totals].sort((left, right) => right[1] - left[1]).slice(0, limit).map(([what, cost]) => ({ what, cost }));
}

export { EMPTY_OFFER, amountWorth, bestReturn, buildOffer, describeBought, nextStep, offerFromFunction, offerFromProjects, skipSpent, valueAt };
