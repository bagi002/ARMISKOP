// Raspodjela budzeta KF prema doprinosu clanica (REQ-SW-855, Issue #337).
// Doprinos (REQ-SW-739) se ne mijenja: ovdje se samo prilagodjava kako KF trosi ono sto dobije.
// Pri punom doprinosu KF brine o svemu; sto je veci prenos upravljanja na republike, KF vise cuva
// vojsku, a najvise smanjuje infrastrukturu i fabrike, racunajuci da njih preuzimaju republike.
const CONFEDERATION_FUNDING = Object.freeze({
  fullContributionPercent: 100,
  // Ispod ovog prenosa (5%) raspodjela ostaje kao ranije.
  minDelegated: 0.05,
  // Zelja kase x max(floor, 1 - nagib x prenos): pri 50% doprinosa infrastruktura/industrija x0.25, obrazovanje x0.6.
  desireCut: Object.freeze({ infrastructure: 1.5, industry: 1.5, education: 0.8 }),
  desireFloor: 0.1,
  // Situacioni faktor tezine x (1 + pomak x prenos): pri 50% vojska x2, infrastruktura/industrija x0.6,
  // obrazovanje x0.85. Vojska tako zadrzava ~85% iznosa koji bi imala pri punom doprinosu.
  weightShift: Object.freeze({ military: 2, infrastructure: -0.8, industry: -0.8, education: -0.3 })
});

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const round2 = (value) => Math.round(value * 100) / 100;
const money = (value) => Math.max(0, Number(value) || 0);

// members = [{ grossIncome, contributionPercent }]; prosjek doprinosa ponderisan bruto prihodom clanica.
function resolveConfederationFunding(members = []) {
  const list = members.filter(Boolean);
  if (!list.length) return null;
  const full = CONFEDERATION_FUNDING.fullContributionPercent;
  const percent = (entry) => Math.max(0, Math.min(full, Number(entry.contributionPercent) || 0));
  const totalGross = list.reduce((sum, entry) => sum + money(entry.grossIncome), 0);
  const average = totalGross > 0
    ? list.reduce((sum, entry) => sum + money(entry.grossIncome) * percent(entry), 0) / totalGross
    : list.reduce((sum, entry) => sum + percent(entry), 0) / list.length;
  const ratio = clamp01(average / full);
  return { contributionPercent: round2(average), ratio: round2(ratio), delegated: round2(1 - ratio), memberCount: list.length };
}

function resolveFundingScales(delegated) {
  const desire = {};
  const weight = {};
  Object.entries(CONFEDERATION_FUNDING.desireCut).forEach(([key, slope]) => {
    desire[key] = round2(Math.max(CONFEDERATION_FUNDING.desireFloor, 1 - slope * delegated));
  });
  Object.entries(CONFEDERATION_FUNDING.weightShift).forEach(([key, shift]) => {
    weight[key] = round2(Math.max(0.1, 1 + shift * delegated));
  });
  return { desire, weight };
}

const BASE_FACTORS = Object.freeze({ military: 1, education: 1, industry: 1, infrastructure: 1, foreign: 1 });

// input = ulaz planStateBudget; vraca novi ulaz sa umanjenim civilnim zeljama i pomjerenim tezinama.
// Zelja nikad ne pada ispod tekucih obaveza ciklusa, a namjenska rezerva (prvi univerzitet) se ne dira.
function applyConfederationFunding(input, funding) {
  if (!funding || funding.delegated < CONFEDERATION_FUNDING.minDelegated) return input;
  const scales = resolveFundingScales(funding.delegated);
  const proposals = { ...input.proposals };
  Object.entries(scales.desire).forEach(([key, scale]) => {
    const proposal = proposals[key];
    if (!proposal || proposal.priority) return;
    const running = money(input.mandatoryNext?.[key]) * (Number(input.cycleTurns) || 1);
    const desired = Math.max(running, Math.round(money(proposal.desired) * scale));
    proposals[key] = { ...proposal, desired, reasons: [`republike preuzimaju dio (zelja x${scale})`, ...(proposal.reasons ?? [])].slice(0, 3) };
  });
  const situation = input.situation ?? { factors: { ...BASE_FACTORS }, reasons: [] };
  const factors = { ...BASE_FACTORS, ...situation.factors };
  Object.entries(scales.weight).forEach(([key, scale]) => { factors[key] = round2(factors[key] * scale); });
  const reason = `clanice daju ${funding.contributionPercent}% punog doprinosa: vojska x${scales.weight.military}, `
    + `infrastruktura i industrija zelja x${scales.desire.infrastructure}, obrazovanje x${scales.desire.education}`;
  return {
    ...input,
    proposals,
    situation: { factors, reasons: [...(situation.reasons ?? []), reason] },
    confederationFunding: { ...funding, scales }
  };
}

export { CONFEDERATION_FUNDING, applyConfederationFunding, resolveConfederationFunding, resolveFundingScales };
