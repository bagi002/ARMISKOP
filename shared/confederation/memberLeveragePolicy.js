import { normalizeMemberStance, resolveLeaveRelationFloor } from './memberStancePolicy.js';

// Uticaj stava i snage clanice na KF (REQ-SW-671).
// Snaga clanice (0..100) gleda se SAMO prema ostalim clanicama KF (ne prema vojsci KF entiteta):
//   populationWeight = udio stanovnistva clanice medju clanicama * broj clanica (1.0 = prosjecna, max 2)
//   militaryWeight   = udio vojnika clanice medju clanicama * broj clanica (1.0 = prosjecna, max 2)
//   strength = 50 * (0.6 * populationWeight + 0.4 * militaryWeight)
// Separatizam (0..1) = 0.7 * independenceDesire/100 + 0.3 * (50 - powerBias)/100.
// Cilj KF je uvijek opstanak: jaka separatisticka clanica -> ustupci i mir; slaba lojalna -> stroza prava;
// slaba separatisticka -> cvrst stav i spremnost na rat za nezavisnost.

const STRENGTH_NEUTRAL = 50;
const LEVERAGE_LIMITS = Object.freeze({
  rightsThresholdMax: 12,
  rightsThresholdMin: -20,
  leaveFloorBoostMax: 15,
  warThresholdShiftMax: 20
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function computeMemberStrength(
  { population = 0, soldiers = 0 },
  { totalPopulation = 0, memberCount = 1, membersSoldiers = 0 } = {}
) {
  const pop = Math.max(0, Number(population) || 0);
  const total = Math.max(0, Number(totalPopulation) || 0);
  const count = Math.max(1, Number(memberCount) || 1);
  const populationWeight = total > 0 ? clamp((pop / total) * count, 0, 2) : 1;
  const own = Math.max(0, Number(soldiers) || 0);
  const peers = Math.max(0, Number(membersSoldiers) || 0);
  const militaryWeight = peers > 0 ? clamp((own / peers) * count, 0, 2) : 1;
  return Math.round(clamp(50 * (0.6 * populationWeight + 0.4 * militaryWeight), 0, 100));
}

function separatismScore(stance) {
  const value = normalizeMemberStance(stance).stance;
  return clamp(0.7 * (value.independenceDesire / 100) + 0.3 * ((50 - value.powerBias) / 100), 0, 1);
}

function describeLeverageMode(sep, strength) {
  const strong = strength >= 0.55;
  if (sep >= 0.5) return strong ? 'ustupci (jaka separatisticka clanica)' : 'cvrst stav (slaba separatisticka clanica)';
  if (sep <= 0.3) return strong ? 'partnerstvo (jaka lojalna clanica)' : 'stroza prava (slaba lojalna clanica)';
  return 'balans';
}

/**
 * Procjena KF prema clanici. strength je 0..100 (null -> neutralno 50).
 * rightsThresholdShift: + strozi prag prihvatanja prava, − blazi.
 * leaveFloorBoost: KF ranije vidi rizik secesije (prag napustanja raste).
 * warThresholdShift: + KF spremnija na rat pri proglasenju nezavisnosti, − sklonija miru.
 * yearlyRelationDrift: godisnji pomak odnosa KF->clanica (stav KF prema clanici).
 */
function assessMemberLeverage({ stance, strength } = {}) {
  const sep = separatismScore(stance ?? {});
  const s = clamp((Number.isFinite(Number(strength)) && strength !== null ? Number(strength) : STRENGTH_NEUTRAL) / 100, 0, 1);
  const rightsThresholdShift = Math.round(clamp(
    12 * (1 - sep) * (1 - s) - 20 * sep * s + 6 * sep * (1 - s),
    LEVERAGE_LIMITS.rightsThresholdMin,
    LEVERAGE_LIMITS.rightsThresholdMax
  ));
  const leaveFloorBoost = Math.round(clamp(LEVERAGE_LIMITS.leaveFloorBoostMax * sep * s, 0, LEVERAGE_LIMITS.leaveFloorBoostMax));
  const warThresholdShift = Math.round(clamp(
    20 * sep * (1 - s) - 20 * s * sep - 5 * s,
    -LEVERAGE_LIMITS.warThresholdShiftMax,
    LEVERAGE_LIMITS.warThresholdShiftMax
  ));
  const yearlyRelationDrift = Math.round(clamp(4 * (0.35 - sep) + 2 * s * sep, -2, 2));
  return {
    separatism: Math.round(sep * 100),
    strength: Math.round(s * 100),
    rightsThresholdShift,
    leaveFloorBoost,
    warThresholdShift,
    yearlyRelationDrift,
    mode: describeLeverageMode(sep, s)
  };
}

// Prag odnosa ispod kojeg clanica proglasava nezavisnost: zelja + teznja republici + snaga clanice.
function resolveMemberLeaveFloor({ stance, strength, leaveRelation = -20 } = {}) {
  const value = normalizeMemberStance(stance ?? {}).stance;
  const base = resolveLeaveRelationFloor(value.independenceDesire, leaveRelation);
  if (base === null) return null;
  const republicPull = Math.round(Math.max(0, -value.powerBias) * 0.2);
  const s = clamp((Number.isFinite(Number(strength)) && strength !== null ? Number(strength) : STRENGTH_NEUTRAL) / 100, 0, 1);
  const strengthPull = Math.round(10 * (s - 0.5) * separatismScore(value));
  return base + republicPull + strengthPull;
}

export {
  LEVERAGE_LIMITS,
  STRENGTH_NEUTRAL,
  assessMemberLeverage,
  computeMemberStrength,
  resolveMemberLeaveFloor,
  separatismScore
};
