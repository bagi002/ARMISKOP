import { ABSOLUTE_SHARE, resolveOverLimitShare } from '../../../shared/weapons/weaponLimits.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { MIX_BIASES, resolveBaseValue, resolveCombatPoints, resolveDesignStats, resolveProductLevel } from './productDesignPolicy.js';

// Poseban model za tender (REQ-SW-1485): firma sa svojim znanjem cilja kriterijume drzave, najvise STRETCH iznad
// svog tehnoloskog nivoa. Napor iznad znanja i dio preko granice kategorije poskupljuju i produzavaju razvoj.
const SPECIAL_MODEL = Object.freeze({
  stretch: 0.3,
  levelStep: 0.01,
  effortCost: 2,
  overLimitCost: 2,
  longEffort: 0.15,
  // Model blizu vrha znanja firme je premijum; slabiji je standardni.
  premiumMargin: 0.05
});

function isMissing(value) {
  return value === null || value === undefined;
}

const CRITERIA = Object.freeze([
  { key: 'attack', minimum: 'minAttack', label: 'napad' },
  { key: 'defense', minimum: 'minDefense', label: 'odbrana' },
  { key: 'health', minimum: 'minHealth', label: 'zdravlje' },
  { key: 'points', minimum: 'minPoints', label: 'poeni po jedinici' }
]);

// Uslovi tendera koje statistike ne ispunjavaju (REQ-SW-296), redom napad, odbrana, zdravlje i poeni.
function listUnmetCriteria(stats, tender) {
  const values = { ...stats, points: resolveCombatPoints(stats) };
  return CRITERIA.filter(({ key, minimum }) => !isMissing(tender[minimum]) && !(Number(values[key] ?? 0) + 1e-9 >= Number(tender[minimum])))
    .map(({ key, minimum, label }) => ({ key, label, value: Number(values[key] ?? 0), required: Number(tender[minimum]) }));
}

function meetsTenderCriteria(stats, tender) {
  return listUnmetCriteria(stats, tender).length === 0;
}

function formatStat(value) {
  return String(Number(Number(value).toFixed(2))).replace('.', ',');
}

function describeUnmetCriteria(stats, tender) {
  return listUnmetCriteria(stats, tender).map((entry) => `${entry.label} ${formatStat(entry.value)} od traženih ${formatStat(entry.required)}`).join(', ');
}

function resolveReachLevel(techLevel) {
  return Number(Math.min(ABSOLUTE_SHARE, Math.max(0, Number(techLevel) || 0) + SPECIAL_MODEL.stretch).toFixed(4));
}

function designAt(category, level, mix) {
  return { category, ...resolveDesignStats(category, level, mix, { ceiling: ABSOLUTE_SHARE }) };
}

// Uravnotezen model koji firma sa tim znanjem sada moze razviti; prikazuje se na obrascu i u razlogu odbijanja.
function resolveReachStats(category, techLevel) {
  const stats = designAt(category, resolveReachLevel(techLevel), 'balanced');
  return { attack: stats.attack, defense: stats.defense, health: stats.health, points: resolveCombatPoints(stats) };
}

// Najjaci model svakog profila koji firma sada moze razviti: ispunjava li ijedan uslove, ispunjava ih i firma.
function listReachDesigns(category, techLevel) {
  return Object.keys(MIX_BIASES).map((mix) => designAt(category, resolveReachLevel(techLevel), mix))
    .map((stats) => ({ attack: stats.attack, defense: stats.defense, health: stats.health, points: resolveCombatPoints(stats) }));
}

// Najslabiji nivo jednog profila koji ispunjava uslove; pocinje od standardnog modela firme.
function findLevel(tender, mix, startLevel, reachLevel) {
  const steps = Math.ceil((reachLevel - startLevel) / SPECIAL_MODEL.levelStep - 1e-9);
  for (let index = 0; index <= steps; index += 1) {
    const level = Number(Math.min(reachLevel, startLevel + index * SPECIAL_MODEL.levelStep).toFixed(4));
    const stats = designAt(tender.category, level, mix);
    if (meetsTenderCriteria(stats, tender)) return { level, mix, stats };
  }
  return null;
}

// Najjeftiniji profil (uravnotezen, napad, odbrana, zdravlje) koji ispunjava uslove, ili null.
function designSpecialModel(tender, techLevel) {
  const reachLevel = resolveReachLevel(techLevel);
  const startLevel = resolveProductLevel(techLevel, 'standard');
  const designs = Object.keys(MIX_BIASES).map((mix) => findLevel(tender, mix, startLevel, reachLevel)).filter(Boolean);
  if (designs.length === 0) return null;
  const best = designs.reduce((winner, design) => (resolveBaseValue(design.stats) < resolveBaseValue(winner.stats) ? design : winner));
  return { ...best, position: best.level > Number(techLevel) - SPECIAL_MODEL.premiumMargin ? 'premium' : 'standard', ...resolveDesignEffort(best, techLevel) };
}

// Mnozilac troska razvoja: 1 u okviru znanja, do 3 uz pun napor i jos do 2 za dio preko granice kategorije.
function resolveDesignEffort({ level, stats }, techLevel) {
  const effort = Math.max(0, Number(level) - Number(techLevel));
  const overLimitShare = resolveOverLimitShare(stats.category, stats);
  return {
    costMultiplier: Number((1 + SPECIAL_MODEL.effortCost * (effort / SPECIAL_MODEL.stretch)
      + SPECIAL_MODEL.overLimitCost * (overLimitShare / (ABSOLUTE_SHARE - 1))).toFixed(4)),
    extraTurns: Number(effort > SPECIAL_MODEL.longEffort) + Number(overLimitShare > 0),
    overLimitShare,
    // Koliko je izrada skuplja nego da se dio preko granice placa kao obican.
    overLimitSurcharge: Number((resolveBaseValue(stats) / resolveWeaponPrice(stats) - 1).toFixed(4))
  };
}

// Najjaci model koji firma moze sama ponuditi bez tendera (REQ-SW-1492), sa istim troskom napora i penalom preko granice.
function designPremiumModel(category, techLevel, mix = 'balanced') {
  const level = resolveReachLevel(techLevel);
  const design = { level, mix, stats: designAt(category, level, mix) };
  return { ...design, ...resolveDesignEffort(design, techLevel) };
}

export {
  SPECIAL_MODEL,
  describeUnmetCriteria,
  designPremiumModel,
  designSpecialModel,
  formatStat,
  listReachDesigns,
  listUnmetCriteria,
  meetsTenderCriteria,
  resolveReachLevel,
  resolveReachStats
};
