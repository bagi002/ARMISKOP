import { PROJECT_RULES } from './companyConstants.js';
import { resolveReferenceProduct } from './productCostPolicy.js';
import { resolveFamilyGain, resolveUpgradeGain } from './technologyPolicy.js';

// Indeks potrebe za naslednikom (plan 6.6).
function resolveSuccessorNeed(input) {
  const techGap = Math.max(Number(input.techLevel) - Number(input.productLevel), Number(input.bestCompetitorLevel ?? 0) - Number(input.productLevel));
  const gap = Math.min(1, Math.max(0, techGap / 0.15));
  const shareBefore = Number(input.shareBefore || 0);
  const shareLoss = shareBefore > 0 ? Math.min(1, Math.max(0, (shareBefore - Number(input.shareNow || 0)) / shareBefore / 0.3)) : 0;
  const marginBefore = Number(input.marginBefore || 0);
  const marginDrop = marginBefore > 0 ? Math.min(1, Math.max(0, (marginBefore - Number(input.marginNow || 0)) / marginBefore / 0.3)) : 0;
  const age = Math.min(1, Math.max(0, Number(input.ageTurns || 0) / Math.max(1, Number(input.typicalLifecycle || 16))));
  const sni = 0.35 * gap + 0.3 * shareLoss + 0.2 * marginDrop + 0.15 * age;
  return { sni: Number(sni.toFixed(4)), parts: { techGap: Number(techGap.toFixed(4)), gap, shareLoss, marginDrop, age } };
}

// Tip projekta: ekonomicna varijanta za cenovno osetljive kupce, nova porodica za veliki jaz.
function chooseSuccessorType(input) {
  if (input.buyersPreferPrice && input.position !== 'economy' && !input.hasEconomyVariant) return 'economy';
  if (input.mixMismatch && !input.hasSpecializedVariant) return 'specialized';
  if (Number(input.techGap) >= 0.08 || Number(input.upgradesInFamily) >= 2) return 'family';
  return 'upgrade';
}

function resolveProjectCost(type, category, costMultiplier = 1) {
  const rule = PROJECT_RULES[type];
  return rule.costShareOfQ * resolveReferenceProduct(category).quarterCost * Number(costMultiplier || 1);
}

function resolveProjectTurns(type, costMultiplier = 1) {
  if (type === 'category') return Math.max(3, Math.round(PROJECT_RULES.category.turns * Number(costMultiplier || 1)));
  return PROJECT_RULES[type].turns;
}

// Ocekivani nivo proizvoda po zavrsetku projekta (T posle dobitka, pozicija vazi i dalje).
function resolveProjectedTech(type, techLevel) {
  if (type === 'upgrade') return Number(techLevel) + resolveUpgradeGain(techLevel);
  if (type === 'family') return Number(techLevel) + resolveFamilyGain(techLevel);
  return Number(techLevel);
}

// Naslednik je nova verzija ili porodica (variant base); ekonomicna i specijalizovana varijanta sire portfolio (REQ-SW-201).
function isSuccessorOf(candidate, product) {
  return candidate.predecessorId === product.id && (candidate.variant ?? 'base') === 'base';
}

// Preuzima prodaju tek kada prodje probnu seriju; neuspeli naslednik ne gasi prethodnika.
function isEstablishedSuccessor(candidate, product) {
  return isSuccessorOf(candidate, product) && ['growth', 'maturity'].includes(candidate.phase);
}

// Naslednik u probi ili prodaji blokira novi razvoj istog tipa za isti proizvod.
function isLiveSuccessor(candidate, product) {
  return isSuccessorOf(candidate, product) && ['trial', 'growth', 'maturity'].includes(candidate.phase);
}

// Kanibalizacija: dodatna prodaja = prognoza naslednika - 70% prognoze starog modela.
function resolveIncrementalDemand(successorForecast, oldForecast) {
  return Math.max(0, Number(successorForecast || 0) - 0.7 * Number(oldForecast || 0));
}

export {
  chooseSuccessorType,
  isEstablishedSuccessor,
  isLiveSuccessor,
  resolveIncrementalDemand,
  resolveProjectCost,
  resolveProjectTurns,
  resolveProjectedTech,
  resolveSuccessorNeed
};
