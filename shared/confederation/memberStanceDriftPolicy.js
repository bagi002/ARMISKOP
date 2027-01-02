import {
  INDEPENDENCE_DESIRE,
  POWER_BIAS,
  normalizeMemberStance
} from './memberStancePolicy.js';

// Pomaci stava clanice nakon interakcije sa KF (REQ-SW-669).

const STANCE_DELTAS = Object.freeze({
  rights_accepted: Object.freeze({ powerBias: 4, independenceDesire: -3 }),
  rights_accepted_countered: Object.freeze({ powerBias: 2, independenceDesire: -1 }),
  rights_rejected: Object.freeze({ powerBias: -5, independenceDesire: 6 }),
  rights_granted: Object.freeze({ powerBias: 3, independenceDesire: -2 })
});

// Promjena stava po poenu ustupka (REQ-SW-1517, REQ-SW-1531): procentni poen doprinosa vrijedi jedan poen.
const STANCE_PER_POINT = Object.freeze({ powerBias: 0.3, independenceDesire: -0.2 });

// Promjena stava između dva stanja ustupaka; zavisi samo od krajnjih stanja, pa je u više koraka ista kao odjednom.
function resolveStanceShift(fromPoints, toPoints) {
  const shift = (perPoint) => Math.round(toPoints * perPoint) - Math.round(fromPoints * perPoint) || 0;
  const delta = { powerBias: shift(STANCE_PER_POINT.powerBias), independenceDesire: shift(STANCE_PER_POINT.independenceDesire) };
  return delta.powerBias || delta.independenceDesire ? delta : null;
}

function clampBias(value) {
  return Math.max(POWER_BIAS.min, Math.min(POWER_BIAS.max, Math.round(Number(value) || 0)));
}

function clampDesire(value) {
  return Math.max(
    INDEPENDENCE_DESIRE.min,
    Math.min(INDEPENDENCE_DESIRE.max, Math.round(Number(value) || 0))
  );
}

function applyStanceDelta(current, delta = {}) {
  const stance = normalizeMemberStance(current).stance;
  const next = normalizeMemberStance({
    powerBias: clampBias(stance.powerBias + Number(delta.powerBias || 0)),
    independenceDesire: clampDesire(stance.independenceDesire + Number(delta.independenceDesire || 0))
  }).stance;
  return {
    before: stance,
    after: next,
    changed: next.powerBias !== stance.powerBias || next.independenceDesire !== stance.independenceDesire
  };
}

function deltaForRightsOutcome({ accepted, hadCounter = false, grantedRights = false } = {}) {
  if (!accepted) return { ...STANCE_DELTAS.rights_rejected };
  const base = hadCounter
    ? { ...STANCE_DELTAS.rights_accepted_countered }
    : { ...STANCE_DELTAS.rights_accepted };
  if (grantedRights) {
    base.powerBias += STANCE_DELTAS.rights_granted.powerBias;
    base.independenceDesire += STANCE_DELTAS.rights_granted.independenceDesire;
  }
  return base;
}

// Manji doprinos je ustupak članici, veći ga oduzima (REQ-SW-1531).
function deltaForContributionChange(beforePercent, afterPercent) {
  const before = Number(beforePercent);
  const after = Number(afterPercent);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
  return resolveStanceShift(-before, -after);
}

export {
  STANCE_DELTAS,
  applyStanceDelta,
  deltaForContributionChange,
  deltaForRightsOutcome,
  resolveStanceShift
};
