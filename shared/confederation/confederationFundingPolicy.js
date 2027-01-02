// Raspodjela budzeta KF prema doprinosu clanica (REQ-SW-855, Issue #337).
// Doprinos (REQ-SW-739) se ne mijenja: ovdje se samo prilagodjava kako KF trosi ono sto dobije.
// Pri punom doprinosu KF brine o svemu; sto je veci prenos upravljanja na republike, KF vise cuva
// vojsku, a najvise smanjuje infrastrukturu i fabrike, racunajuci da njih preuzimaju republike.
const CONFEDERATION_FUNDING = Object.freeze({
  fullContributionPercent: 100,
  // Ispod ovog prenosa (5%) raspodjela ostaje kao ranije.
  minDelegated: 0.05,
  // Vrijednost ponude x max(floor, 1 - nagib x prenos): pri 50% doprinosa infrastruktura/industrija x0.25, obrazovanje x0.6.
  desireCut: Object.freeze({ infrastructure: 1.5, industry: 1.5, education: 0.8 }),
  desireFloor: 0.1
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
  Object.entries(CONFEDERATION_FUNDING.desireCut).forEach(([key, slope]) => {
    desire[key] = round2(Math.max(CONFEDERATION_FUNDING.desireFloor, 1 - slope * delegated));
  });
  return { desire };
}

export { CONFEDERATION_FUNDING, resolveConfederationFunding, resolveFundingScales };
