import { addToComposition, takeFromComposition } from '../economy/nationalityPolicy.js';
import { UPRISING_NATIONAL_SHARE } from '../economy/exilePolicy.js';

// bonuses: { [bonusKey]: vrednost } iz resolveGovernmentBonuses; prazan objekat znaci bez vlade.
function bonusValue(bonuses, key) {
  const value = Number(bonuses?.[key]);
  return Number.isFinite(value) ? value : 0;
}

// Mnozilac 1 + bonus (npr. -0.15 -> 0.85), nikad ispod nule.
function bonusFactor(bonuses, key) {
  return Math.max(0, 1 + bonusValue(bonuses, key));
}

function scaleByBonus(amount, bonuses, key) {
  return (Number(amount) || 0) * bonusFactor(bonuses, key);
}

// Mobilizator: prelaz u aktivni sastav kraci za round(snaga) poteza, ali traje bar 1 potez.
function resolveTransitTurns(baseTurns, bonuses) {
  const cut = Math.round(-bonusValue(bonuses, 'mobilizationTurns'));
  return Math.max(1, Math.floor(Number(baseTurns) || 0) - Math.max(0, cut));
}

// Red i mir: prag udela nacionalnosti za ustanak protiv drzave, osnovno 80%, najvise 92%.
function resolveUprisingThreshold(bonuses, baseShare = UPRISING_NATIONAL_SHARE) {
  return Math.min(0.99, baseShare + Math.max(0, bonusValue(bonuses, 'uprisingThreshold')));
}

// Integrator: u gradu koji drzava zvanicno drzi (nije okupiran) udeo `rate` stanovnika drugih
// nacionalnosti prelazi u nacionalnost drzave; uzima se srazmerno stranim nacionalnostima.
function applyAssimilation(composition, homeNationality, rate) {
  const share = Math.max(0, Number(rate) || 0);
  if (share <= 0 || homeNationality === null || homeNationality === undefined) return { composition, assimilated: 0 };
  const home = Number(homeNationality);
  const foreign = new Map([...composition].filter(([nationality, count]) => Number(nationality) !== home && count > 0));
  let foreignTotal = 0;
  foreign.forEach((count) => { foreignTotal += count; });
  const converting = Math.floor(foreignTotal * share);
  if (converting <= 0) return { composition, assimilated: 0 };
  const next = new Map(composition);
  addToComposition(next, takeFromComposition(foreign, converting), -1);
  next.set(home, (next.get(home) ?? 0) + converting);
  return { composition: next, assimilated: converting };
}

// Poreznik i Industrijalac: porez i prihod fabrika grada (pre kazne okupacije i poreza dijaspore).
function applyGovernmentIncome(income, bonuses) {
  const taxFactor = bonusFactor(bonuses, 'cityTax');
  const profitFactor = bonusFactor(bonuses, 'factoryProfit');
  if (taxFactor === 1 && profitFactor === 1) return { ...income, governmentBonus: 0 };
  const taxIncome = income.taxIncome * taxFactor;
  const factoryIncome = income.factoryIncome * profitFactor;
  return {
    ...income,
    taxIncome,
    factoryIncome,
    profitByFactory: (income.profitByFactory ?? []).map((profit) => profit * profitFactor),
    governmentBonus: taxIncome + factoryIncome - income.taxIncome - income.factoryIncome
  };
}

// Cuvar pogona: pad XP fabrike posle umanjenja od inzenjera odrzavanja mnozi se jos sa (1 + bonus).
function resolveFactoryDecayReduction(engineerReduction, bonuses, energyDecayFactor = 1) {
  const own = Math.min(1, Math.max(0, Number(engineerReduction) || 0));
  // Energetika (REQ-SW-1696) množi preostali pad.
  return 1 - (1 - own) * bonusFactor(bonuses, 'factoryXpDecay') * energyDecayFactor;
}

// Mnozioci cena koje drzava placa (Tehnolog, Graditelj), za prikaz i naplatu.
function resolveGovernmentCostFactors(bonuses) {
  return {
    factoryXp: bonusFactor(bonuses, 'factoryXpCost'),
    infrastructure: bonusFactor(bonuses, 'infrastructureCost')
  };
}

export {
  applyGovernmentIncome,
  resolveFactoryDecayReduction,
  resolveGovernmentCostFactors,
  applyAssimilation,
  bonusFactor,
  bonusValue,
  resolveTransitTurns,
  resolveUprisingThreshold,
  scaleByBonus
};
