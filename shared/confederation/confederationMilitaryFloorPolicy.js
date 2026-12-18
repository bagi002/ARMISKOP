// KF cuva vojni budzet kada prihod padne (Issue #360, REQ-SW-885): kad je ocekivani priliv KF manji nego u
// prethodnom primijenjenom ciklusu, procenat Vojske raste dok vojska ne dobije bar isti iznos po potezu kao tada.
// Razliku daju druge kase utvrdjenim redom (REQ-SW-855): prvo Infrastruktura i Industrija, pa Obrazovanje,
// pa Spoljne obaveze; nijedna ne pada ispod svojih obaveza ciklusa, a namjenska rezerva se ne dira.
const MILITARY_FLOOR = Object.freeze({
  maxShare: 50,
  cutOrder: Object.freeze([
    Object.freeze(['infrastructure', 'industry']),
    Object.freeze(['education']),
    Object.freeze(['foreign'])
  ])
});

const money = (value) => Math.max(0, Number(value) || 0);

// previousCycle = { applied, forecast: { expectedIncome }, decision: { shares } } (budgetCycleRepository).
// Vraca { amount, income } vojnog priliva po potezu tog ciklusa; null kada ciklus nije primijenjen.
function resolveMilitaryFloorReference(previousCycle) {
  if (!previousCycle?.applied) return null;
  const income = money(previousCycle.forecast?.expectedIncome);
  const share = money(previousCycle.decision?.shares?.military);
  if (income <= 0 || share <= 0) return null;
  return { amount: (income * share) / 100, income };
}

// Najmanji procenat kase: obaveze ciklusa (zaokruzeno navise); kasa sa namjenskom rezervom zadrzava svoj procenat.
function resolveFloorMinimums(lines, incomeCycle) {
  return Object.fromEntries(lines.map((line) => [
    line.key,
    line.priority ? line.share : Math.min(100, Math.ceil((money(line.mandatory) / incomeCycle) * 100))
  ]));
}

function takeFromGroup(shares, minimums, group, need) {
  let taken = 0;
  const cuts = {};
  while (taken < need) {
    const donor = group
      .map((key) => ({ key, room: (shares[key] ?? 0) - (minimums[key] ?? 0) }))
      .filter((entry) => entry.room > 0)
      .sort((left, right) => right.room - left.room)[0];
    if (!donor) break;
    shares[donor.key] -= 1;
    cuts[donor.key] = (cuts[donor.key] ?? 0) + 1;
    taken += 1;
  }
  return { taken, cuts };
}

// plan = rezultat planStateBudget ({ shares, lines }); vraca { shares, floor } gdje je floor null kada pravilo ne vazi.
function applyMilitaryFloor(plan, { reference, expectedIncome, cycleTurns }) {
  const income = money(expectedIncome);
  if (!reference || income <= 0 || income >= reference.income) return { shares: plan.shares, floor: null };
  const target = Math.min(MILITARY_FLOOR.maxShare, Math.ceil((reference.amount / income) * 100));
  const shares = { ...plan.shares };
  if (shares.military >= target) return { shares, floor: null };
  const minimums = resolveFloorMinimums(plan.lines, income * (Number(cycleTurns) || 1));
  let need = target - shares.military;
  const cuts = {};
  for (const group of MILITARY_FLOOR.cutOrder) {
    if (need <= 0) break;
    const result = takeFromGroup(shares, minimums, group, need);
    Object.assign(cuts, result.cuts);
    need -= result.taken;
  }
  const raised = Object.values(cuts).reduce((sum, value) => sum + value, 0);
  if (raised <= 0) return { shares: plan.shares, floor: null };
  const from = shares.military;
  shares.military += raised;
  return {
    shares,
    floor: { amount: Math.round(reference.amount), from, to: shares.military, target, cuts, short: Math.max(0, need) }
  };
}

const CUT_LABELS = Object.freeze({
  infrastructure: 'Infrastruktura', industry: 'Industrija', education: 'Obrazovanje', foreign: 'Spoljne obaveze'
});

function describeMilitaryFloor(floor) {
  const cuts = Object.entries(floor.cuts).map(([key, value]) => `${CUT_LABELS[key] ?? key} -${value}%`).join(', ');
  const short = floor.short > 0 ? `; do ${floor.target}% fali ${floor.short}% (ostale kase su na obavezama)` : '';
  return `KF cuva vojni budzet ${floor.amount.toLocaleString('sr-RS')} EUR/potez uprkos padu priliva: `
    + `Vojska ${floor.from}% -> ${floor.to}% (${cuts})${short}`;
}

export { MILITARY_FLOOR, applyMilitaryFloor, describeMilitaryFloor, resolveMilitaryFloorReference };
