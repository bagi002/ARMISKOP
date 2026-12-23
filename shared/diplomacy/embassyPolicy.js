import { findPerk } from '../government/governmentCatalog.js';
import { resolveBreakIn } from '../government/governmentBonusPolicy.js';
import { resolvePerkLevel, resolvePerkStrength } from '../government/perkProgressPolicy.js';

// Ambasade i diplomate (REQ-SW-652, REQ-SW-653): veca ambasada prima vise diplomata i pojacava svakoga.
const EMBASSY_MAX_LEVEL = 5;
const EMBASSY_LEVEL_COST = 15000;
const EMBASSY_LEVEL_MULTIPLIER = 0.25;
const DIPLOMAT_BASE_EFFECT = 1.5;
const DIPLOMAT_EFFECT_PER_LEVEL = 0.25;
const DIPLOMAT_MAX_EFFECT = 3;
const DIPLOMAT_PERK = 'diplomat';

// Cijena prelaska na nivo L (nivo 1 je gradnja); null kada je ambasada na najvecem nivou.
function resolveEmbassyUpgradeCost(level) {
  const next = Math.max(0, Number(level) || 0) + 1;
  return next > EMBASSY_MAX_LEVEL ? null : EMBASSY_LEVEL_COST * next;
}

function resolveEmbassyCapacity(level) {
  return Math.max(0, Math.min(EMBASSY_MAX_LEVEL, Number(level) || 0));
}

function resolveEmbassyMultiplier(level) {
  return 1 + EMBASSY_LEVEL_MULTIPLIER * Math.max(0, resolveEmbassyCapacity(level) - 1);
}

// Sposobnost inzenjera kao diplomate, bez ambasade i uhodavanja.
function resolveDiplomatSkill(engineer) {
  const levels = Math.max(0, (Number(engineer.level) || 1) - 1);
  const perk = findPerk(engineer.perkKey)?.key === DIPLOMAT_PERK ? resolvePerkStrength(resolvePerkLevel(engineer.perkXp)) : 0;
  return Math.min(DIPLOMAT_MAX_EFFECT, DIPLOMAT_BASE_EFFECT + DIPLOMAT_EFFECT_PER_LEVEL * levels + perk);
}

// Doprinos odnosu u potezu koji se obracunava; prvi potez na duznosti je 50%, kao u vladi.
function resolveDiplomatEffect({ engineer, embassyLevel, assignedTurn, nextTurn }) {
  const effect = resolveDiplomatSkill(engineer) * resolveEmbassyMultiplier(embassyLevel) * resolveBreakIn(assignedTurn, nextTurn - 1);
  return Math.round(effect * 100) / 100;
}

// Korist diplomate u ambasadi datog nivoa (REQ-SW-1391), istim racunom kao obracun poteza: prvi potez i dalje.
function resolveDiplomatBenefit(engineer, embassyLevel, currentTurn) {
  const nextTurn = Number(currentTurn) + 1;
  return {
    firstTurn: resolveDiplomatEffect({ engineer, embassyLevel, assignedTurn: Number(currentTurn), nextTurn }),
    perTurn: resolveDiplomatEffect({ engineer, embassyLevel, assignedTurn: Number(currentTurn) - 1, nextTurn })
  };
}

export {
  DIPLOMAT_MAX_EFFECT,
  EMBASSY_LEVEL_COST,
  EMBASSY_MAX_LEVEL,
  resolveDiplomatBenefit,
  resolveDiplomatEffect,
  resolveDiplomatSkill,
  resolveEmbassyCapacity,
  resolveEmbassyMultiplier,
  resolveEmbassyUpgradeCost
};
