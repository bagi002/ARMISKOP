import { holderOf } from './generalGeometry.js';
import { memberStrengthMultiplier, strengthPercent } from './generalMemberStrength.js';

// Raspored vojske konfederacije prema stanju u republikama (Issue #339, REQ-SW-865/866).
// world.memberUnrest: [{ stateId, name, independenceDesire, powerBias, relation }] samo za vojsku KF.
// Napetost republike (0..1) raste sa zeljom za nezavisnoscu i losim odnosom prema KF; faktor garnizona
// je 1 + 0.9 * napetost (najvise 1.9). Lojalna republika (jaka KF, mala zelja, nenegativan odnos) ima 0.7.
// Issue #375 (REQ-SW-893): vojna snaga republike mnozi dio napetosti od zelje (0.4 bez vojske .. 1.6 na pola
// snage KF, generalMemberStrength), pa je napetost najvise 0.65 * 1.6 + 0.35 = 1.39, a faktor 2.25.
const DESIRE_CALM = 30;
const DESIRE_SPAN = 50;
const RELATION_CALM = 10;
const RELATION_SPAN = 70;
const DESIRE_SHARE = 0.65;
const TENSION_BOOST = 0.9;
const LOYAL_FACTOR = 0.7;
const LOYAL_BIAS_MIN = 15;
const SECURITY_TENSION_MIN = 0.5;

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const round2 = (value) => Math.round(value * 100) / 100;

function memberTension(member) {
  const desire = Number(member.independenceDesire) || 0;
  const relation = Number(member.relation) || 0;
  const desirePart = clamp01((desire - DESIRE_CALM) / DESIRE_SPAN);
  const relationPart = clamp01((RELATION_CALM - relation) / RELATION_SPAN);
  const baseTension = round2(DESIRE_SHARE * desirePart + (1 - DESIRE_SHARE) * relationPart);
  const strength = memberStrengthMultiplier(member);
  const tension = round2(DESIRE_SHARE * desirePart * strength + (1 - DESIRE_SHARE) * relationPart);
  const strengthBoost = round2(tension - baseTension);
  const loyal = baseTension === 0 && Number(member.powerBias) >= LOYAL_BIAS_MIN;
  const factor = loyal ? LOYAL_FACTOR : round2(1 + TENSION_BOOST * tension);
  return {
    ...member, stateId: Number(member.stateId), desire, relation, baseTension, strengthBoost, strength: round2(strength),
    tension, loyal, factor,
    strengthPercent: strengthPercent(member)
  };
}

function resolveMemberUnrest(world) {
  return new Map((world.memberUnrest ?? []).map((member) => [Number(member.stateId), memberTension(member)]));
}

// Tezina grada mnozi se faktorom republike; grad uz neprijateljsku granicu ne pada ispod 1 (granica ne ostaje prazna).
function applyMemberUnrest(world, posts) {
  const unrest = resolveMemberUnrest(world);
  if (!unrest.size) return [];
  const touched = new Map();
  for (const post of posts) {
    const member = unrest.get(holderOf(world, post.center));
    if (!member || member.factor === 1) continue;
    const factor = post.weight > 1 ? Math.max(1, member.factor) : member.factor;
    post.unrest = factor;
    post.weight = round2(post.weight * factor);
    touched.set(member.stateId, member);
  }
  return [...touched.values()].sort((left, right) => right.factor - left.factor || left.stateId - right.stateId);
}

function districtWeight(district) {
  const posts = district.posts ?? [];
  if (!posts.length) return 1;
  return posts.reduce((sum, post) => sum + (post.unrest ?? 1), 0) / posts.length;
}

// Udio jedinica po okrugu: bez razlike u tezini isto kao ranije (jednako, visak prvim okruzima); inace
// najmanje 2 po okrugu (jezgro brigade) kada ima dovoljno jedinica, a ostatak srazmjerno tezini.
function weightedShares(total, weights) {
  const count = weights.length;
  if (!count) return [];
  if (weights.every((weight) => weight === weights[0])) {
    return weights.map((_, index) => Math.floor(total / count) + (index < total % count ? 1 : 0));
  }
  const floor = total >= 2 * count ? 2 : (total >= count ? 1 : 0);
  const sum = weights.reduce((acc, weight) => acc + weight, 0) || count;
  const ideal = weights.map((weight) => (total * weight) / sum);
  const shares = ideal.map((value) => Math.max(floor, Math.floor(value)));
  const pick = (score) => shares.map((_, index) => index)
    .filter((index) => score(index) !== null)
    .sort((a, b) => score(b) - score(a) || a - b)[0];
  let left = total - shares.reduce((acc, value) => acc + value, 0);
  for (; left > 0; left -= 1) shares[pick((index) => ideal[index] - shares[index])] += 1;
  for (; left < 0; left += 1) shares[pick((index) => (shares[index] > floor ? shares[index] - ideal[index] : null))] -= 1;
  return shares;
}

function describeMember(member) {
  const strength = member.strengthBoost !== 0 && member.strengthPercent !== null ? `, vojska ${member.strengthPercent}% KF` : '';
  return `${member.name ?? `#${member.stateId}`} x${member.factor} (težnja ${Math.round(member.desire)}%, odnos ${Math.round(member.relation)}${strength})`;
}

function unrestNote(touched) {
  if (!touched.length) return null;
  const raised = touched.filter(({ factor }) => factor > 1).map(describeMember);
  const lowered = touched.filter(({ factor }) => factor < 1).map(describeMember);
  const parts = [];
  if (raised.length) parts.push(`pojačano u ${raised.join(', ')}`);
  if (lowered.length) parts.push(`smanjeno u lojalnim: ${lowered.join(', ')}`);
  return `Unutrašnja sigurnost KF: ${parts.join('; ')}.`;
}

export {
  LOYAL_FACTOR, SECURITY_TENSION_MIN, applyMemberUnrest, districtWeight, memberTension, resolveMemberUnrest,
  unrestNote, weightedShares
};
