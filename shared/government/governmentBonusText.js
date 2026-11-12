import { findPerk } from './governmentCatalog.js';

function percent(value, digits = 1) {
  const rounded = Math.abs(value * 100).toFixed(digits).replace(/\.0+$/, '');
  return `${value < 0 ? '-' : '+'}${rounded}%`;
}

function plainPercent(value, digits = 1) {
  return `${(value * 100).toFixed(digits).replace(/\.0+$/, '')}%`;
}

// Tekst efekta za datu vrednost bonusa (puna snaga perka ili trenutni bonus drzave).
const BONUS_TEXT = Object.freeze({
  armyUpkeep: (v) => `Odrzavanje vojske ${percent(v)}`,
  procurementPrice: (v) => `Cena novih ugovora o nabavci oruzja ${percent(v)}`,
  mobilizationTurns: (v) => `Prelaz jedinica u aktivni sastav kraci za ${Math.round(-v)} potez (najmanje 1 potez); snaga ${plainPercent(-v, 0)}`,
  engineerStartLevel: (v) => `Pocetni nivo novih inzenjera sa univerziteta drzave ${percent(v)}`,
  universityUpkeep: (v) => `Odrzavanje univerziteta ${percent(v)}`,
  engineerEmigration: (v) => `Sansa da inzenjer napusti drzavu ${percent(v)}`,
  factoryProfit: (v) => `Prihod fabrika u gradovima drzave ${percent(v)}`,
  factoryXpCost: (v) => `Cena XP ulaganja u fabrike ${percent(v)}`,
  factoryXpDecay: (v) => `Gubitak XP fabrika po potezu ${percent(v)}`,
  infrastructureCost: (v) => `Cena ulaganja u infrastrukturu ${percent(v)}`,
  cityAttraction: (v) => `Privlacnost gradova drzave za svetsku i ratnu selidbu ${percent(v)}`,
  unTax: (v) => `Porez UN ${percent(v)}`,
  weaponSaleIncome: (v) => `Prihod prodavca od prodaje oruzja ${percent(v)}`,
  peacePayments: (v) => `Rate reparacija i danak koje drzava placa ${percent(v)} (dug se umanjuje za punu ratu)`,
  cityTax: (v) => `Porez gradova drzave ${percent(v)}`,
  creditInterest: (v) => `Kamata na nove kredite i MMF zajmove koje drzava uzima ${percent(v)}`,
  assimilation: (v) => `Svakog poteza ${plainPercent(v, 2)} stanovnika drugih nacionalnosti u gradovima koje drzava zvanicno drzi prelazi u nacionalnost drzave`,
  uprisingThreshold: (v) => `Prag za ustanak protiv drzave: udeo nacionalnosti mora biti veci od ${plainPercent(0.8 + v)} (umesto 80%)`,
  occupationExodus: (v) => `Iseljavanje iz gradova koje drzava okupira ${plainPercent(0.02 * (1 + v), 2)} po potezu (umesto 2%)`,
  populationEmigration: (v) => `Broj iseljenih iz gradova drzave u svetskoj i ratnoj selidbi ${percent(v)}`
});

function describeBonus(key, value) {
  const format = BONUS_TEXT[key];
  return format ? format(Number(value) || 0) : `${key}: ${value}`;
}

// Opis perka na punoj snazi (maksimalne vrednosti efekata).
function describePerk(perkKey) {
  const perk = findPerk(perkKey);
  if (!perk) return '';
  return perk.effects.map((effect) => describeBonus(effect.bonus, effect.max)).join('; ');
}

// Opis perka na zadatoj snazi 0..1.
function describePerkAtStrength(perkKey, strength) {
  const perk = findPerk(perkKey);
  if (!perk) return '';
  return perk.effects.map((effect) => describeBonus(effect.bonus, effect.max * strength)).join('; ');
}

function listBonusTexts(bonuses = {}) {
  return Object.entries(bonuses)
    .filter(([, value]) => Math.abs(Number(value) || 0) > 1e-9)
    .map(([key, value]) => ({ key, value, text: describeBonus(key, value) }));
}

export { describeBonus, describePerk, describePerkAtStrength, listBonusTexts };
