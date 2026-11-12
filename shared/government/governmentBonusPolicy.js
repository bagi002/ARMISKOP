import { PREMIER_POST, findPerk, resolveBasePerk } from './governmentCatalog.js';
import { resolvePerkLevel, resolvePerkStrength } from './perkProgressPolicy.js';

const PREMIER_COORDINATION_MAX = 0.25;
const PREMIER_PERSONAL_SHARE = 0.5;
const OFF_MINISTRY_SHARE = 1 / 3;
const BREAK_IN_SHARE = 0.5;

function resolvePostPerkLevel(engineer) {
  if (Number.isFinite(engineer?.perkLevel)) return engineer.perkLevel;
  return resolvePerkLevel(engineer?.perkXp);
}

// Prvi potez na funkciji (potez imenovanja) deluje sa 50%, posle punom snagom.
function resolveBreakIn(appointedTurn, currentTurn) {
  return Number(currentTurn) > Number(appointedTurn) ? 1 : BREAK_IN_SHARE;
}

function resolvePremierCoordination(premier, currentTurn) {
  if (!premier?.engineer) return 1;
  const strength = resolvePerkStrength(resolvePostPerkLevel(premier.engineer));
  return 1 + PREMIER_COORDINATION_MAX * strength * resolveBreakIn(premier.appointedTurn, currentTurn);
}

// Ministar sa perkom svog ministarstva daje taj perk; inace osnovni perk ministarstva na 1/3,
// racunat sa nivoom max(1, floor(nivo inzenjera / 3)).
function resolveMinisterContribution(entry, coordination, currentTurn) {
  const engineer = entry.engineer;
  const perk = findPerk(engineer?.perkKey);
  const breakIn = resolveBreakIn(entry.appointedTurn, currentTurn);
  if (perk && perk.ministry === entry.post) {
    const strength = resolvePerkStrength(resolvePostPerkLevel(engineer)) * breakIn * coordination;
    return { perkKey: perk.key, strength, matching: true, breakIn };
  }
  const base = resolveBasePerk(entry.post);
  const fallbackLevel = Math.max(1, Math.floor((Number(engineer?.level) || 1) / 3));
  const strength = resolvePerkStrength(fallbackLevel) * OFF_MINISTRY_SHARE * breakIn * coordination;
  return { perkKey: base?.key ?? null, strength, matching: false, breakIn };
}

function resolvePremierPersonal(premier, currentTurn) {
  const perk = findPerk(premier?.engineer?.perkKey);
  if (!perk) return null;
  const breakIn = resolveBreakIn(premier.appointedTurn, currentTurn);
  const strength = resolvePerkStrength(resolvePostPerkLevel(premier.engineer)) * PREMIER_PERSONAL_SHARE * breakIn;
  return { perkKey: perk.key, strength, matching: true, breakIn };
}

function keepStrongest(strengths, contribution) {
  if (!contribution?.perkKey) return;
  const capped = Math.min(1, contribution.strength);
  strengths[contribution.perkKey] = Math.max(strengths[contribution.perkKey] ?? 0, capped);
}

function buildBonuses(strengths) {
  const bonuses = {};
  for (const [perkKey, strength] of Object.entries(strengths)) {
    for (const effect of findPerk(perkKey)?.effects ?? []) {
      bonuses[effect.bonus] = (bonuses[effect.bonus] ?? 0) + effect.max * strength;
    }
  }
  return bonuses;
}

// posts: [{ post, appointedTurn, engineer: { perkKey, perkXp|perkLevel, level } }]
function resolveGovernmentBonuses(posts = [], currentTurn = 0) {
  const premier = posts.find((entry) => entry.post === PREMIER_POST && entry.engineer) ?? null;
  const coordination = resolvePremierCoordination(premier, currentTurn);
  const strengths = {};
  const details = {};
  for (const entry of posts) {
    if (!entry.engineer || entry.post === PREMIER_POST) continue;
    const contribution = resolveMinisterContribution(entry, coordination, currentTurn);
    details[entry.post] = contribution;
    keepStrongest(strengths, contribution);
  }
  const personal = resolvePremierPersonal(premier, currentTurn);
  if (premier) details[PREMIER_POST] = { ...(personal ?? {}), coordination };
  keepStrongest(strengths, personal);
  return { bonuses: buildBonuses(strengths), strengths, details, coordination };
}

export {
  BREAK_IN_SHARE,
  OFF_MINISTRY_SHARE,
  PREMIER_COORDINATION_MAX,
  PREMIER_PERSONAL_SHARE,
  resolveBreakIn,
  resolveGovernmentBonuses,
  resolveMinisterContribution
};
