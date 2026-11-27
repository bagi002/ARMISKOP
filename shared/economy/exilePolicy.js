import { filterDiasporaReceivers } from './exileJurisdictionPolicy.js';

const EXILE_DIASPORA_TAX_SHARE = 0.2;
// Jedinstven prag ustanka (tiket smanjenje praga, REQ-SW-707): grad ustaje kada je u njemu vise od 35% nacije.
const UPRISING_NATIONAL_SHARE = 0.35;
const UPRISING_RADIUS_STEPS = [
  { maxPopulation: 20000, radius: 1 },
  { maxPopulation: 60000, radius: 2 }
];
const UPRISING_MAX_RADIUS = 3;

// Porez grada (vec umanjen za kaznu okupacije) deli se: za svaku nacionalnost vlade u egzilu
// 20% poreza srazmerno udelu njenih stanovnika ide toj vladi, ostatak drzavi koja drzi grad.
// exilesByNationality: Map(nationalityId -> [drzave]); vlade iste nacionalnosti dijele iznos jednako.
// jurisdiction: { cityStateId, jurisdictionOf } - samo vlade cija je jurisdikcija drzava grada (REQ-SW-697).
function splitDiasporaTax(taxIncome, composition, exilesByNationality, jurisdiction = null) {
  const tax = Math.max(0, Number(taxIncome) || 0);
  if (tax === 0 || !composition || !exilesByNationality || exilesByNationality.size === 0) {
    return { hostTaxIncome: tax, diasporaTax: 0, shares: [] };
  }
  let total = 0;
  for (const [, count] of composition) total += Math.max(0, Number(count) || 0);
  if (total <= 0) return { hostTaxIncome: tax, diasporaTax: 0, shares: [] };

  const shares = [];
  for (const [nationalityId, count] of composition) {
    const value = Math.max(0, Number(count) || 0);
    const receivers = filterDiasporaReceivers(
      exilesByNationality.get(Number(nationalityId)) ?? [], jurisdiction?.cityStateId, jurisdiction?.jurisdictionOf
    );
    if (value === 0 || receivers.length === 0) continue;
    const amount = (tax * EXILE_DIASPORA_TAX_SHARE * (value / total)) / receivers.length;
    receivers.forEach((stateId) => shares.push({ stateId, amount }));
  }
  const diasporaTax = shares.reduce((sum, share) => sum + share.amount, 0);
  return { hostTaxIncome: tax - diasporaTax, diasporaTax, shares };
}

// Poluprecnik kruzne teritorije ustanka (broj prstenova heksagona) po broju stanovnika nacije ustanka u gradu
// (vise sunarodnika = vise snage ustanka, REQ-SW-707).
function resolveUprisingRadius(population) {
  const value = Math.max(0, Number(population) || 0);
  const step = UPRISING_RADIUS_STEPS.find((entry) => value <= entry.maxPopulation);
  return step ? step.radius : UPRISING_MAX_RADIUS;
}

// threshold: prag protiv ciljne drzave (osnovno 35%, Red i mir ga podize do 47%).
function isUprisingShare(share, threshold = UPRISING_NATIONAL_SHARE) {
  return Number(share) > threshold;
}

export {
  EXILE_DIASPORA_TAX_SHARE,
  UPRISING_MAX_RADIUS,
  UPRISING_NATIONAL_SHARE,
  UPRISING_RADIUS_STEPS,
  isUprisingShare,
  resolveUprisingRadius,
  splitDiasporaTax
};
