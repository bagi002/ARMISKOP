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
  armyUpkeep: (v) => `Održavanje vojske ${percent(v)}`,
  procurementPrice: (v) => `Cijena novih ugovora o nabavci oružja ${percent(v)}`,
  mobilizationTurns: (v) => `Prelaz jedinica u aktivni sastav kraći za ${Math.round(-v)} potez (najmanje 1 potez); snaga ${plainPercent(-v, 0)}`,
  engineerStartLevel: (v) => `Početni nivo novih inženjera sa univerziteta države ${percent(v)}`,
  universityUpkeep: (v) => `Održavanje univerziteta ${percent(v)}`,
  engineerEmigration: (v) => `Šansa da inženjer napusti državu ${percent(v)}`,
  factoryProfit: (v) => `Prihod fabrika u gradovima države ${percent(v)}`,
  factoryXpCost: (v) => `Cijena XP ulaganja u fabrike ${percent(v)}`,
  factoryXpDecay: (v) => `Gubitak XP fabrika po potezu ${percent(v)}`,
  infrastructureCost: (v) => `Cijena ulaganja u infrastrukturu ${percent(v)}`,
  cityAttraction: (v) => `Privlačnost gradova države za svjetsku i ratnu selidbu ${percent(v)}`,
  unTax: (v) => `Porez UN ${percent(v)}`,
  weaponSaleIncome: (v) => `Prihod prodavca od prodaje oružja ${percent(v)}`,
  peacePayments: (v) => `Rate reparacija i danak koje država plaća ${percent(v)} (dug se umanjuje za punu ratu)`,
  cityTax: (v) => `Porez gradova države ${percent(v)}`,
  creditInterest: (v) => `Kamata na nove kredite i MMF zajmove koje država uzima ${percent(v)}`,
  assimilation: (v) => `Svakog poteza ${plainPercent(v, 2)} stanovnika drugih nacionalnosti u gradovima koje država zvanično drži prelazi u nacionalnost države`,
  uprisingThreshold: (v) => `Prag za ustanak protiv države: udio nacionalnosti mora biti veći od ${plainPercent(0.8 + v)} (umjesto 80%)`,
  occupationExodus: (v) => `Iseljavanje iz gradova koje država okupira ${plainPercent(0.02 * (1 + v), 2)} po potezu (umjesto 2%)`,
  populationEmigration: (v) => `Broj iseljenih iz gradova države u svjetskoj i ratnoj selidbi ${percent(v)}`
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
