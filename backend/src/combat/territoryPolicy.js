import { resolveWeaponCombatIndex } from '../../../shared/weapons/weaponPoints.js';
import { canonicalizeCombatNumber, countCategoryQuantity, groundOccupationCategories } from './combatCategories.js';

const MINIMUM_ADVANTAGE = 0.05;
// km2 po jedinici manevarske snage za tromesecni krug pri punom tempu; manevarska snaga je
// nepodeljen indeks ATK + 0.8 DEF + 0.3 HELTH (poeni su taj indeks / 3), isti tempo kao battle-v3.
const TEMPO_KM2_PER_MANEUVER_POINT = 0.31;
// Prednost u prodoru (2:1) od koje strana napreduje punim tempom.
const FULL_TEMPO_ADVANTAGE = 0.5;
// Najveci pomeraj po krugu kao udeo dubine operacije u smeru napredovanja.
const MAXIMUM_SHIFT_RATIO = 0.25;
const ATTACKER_CONCLUSION_RATIO = 0.5;

function resolveRelativeAdvantage(attackerPushPoints, defenderPushPoints) {
  const denominator = Math.max(attackerPushPoints, defenderPushPoints, 1);

  return canonicalizeCombatNumber((attackerPushPoints - defenderPushPoints) / denominator);
}

function canOccupyTerritory(survivingStacks) {
  return countCategoryQuantity(survivingStacks, groundOccupationCategories) > 0;
}

function resolveTempoFactor(relativeAdvantage) {
  return Math.min(1, Math.abs(relativeAdvantage) / FULL_TEMPO_ADVANTAGE);
}

// Dubina operacije u smeru napredovanja: cilj za napadaca, zaledje za odbranu.
function resolveOperationDepth(advancingRole, targetTerritory, backlineTerritory) {
  const depth = advancingRole === 'attacker' ? targetTerritory : backlineTerritory;
  return Math.max(0, Number(depth) || 0);
}

function resolveShiftMagnitude({ maneuverStrength, relativeAdvantage, operationDepth }) {
  const capacity = Math.max(0, maneuverStrength) * TEMPO_KM2_PER_MANEUVER_POINT * resolveTempoFactor(relativeAdvantage);
  const ceiling = operationDepth > 0 ? operationDepth * MAXIMUM_SHIFT_RATIO : capacity;
  return Math.round(Math.min(capacity, ceiling));
}

function resolveFrontShift({
  attackerPushPoints,
  defenderPushPoints,
  targetTerritory,
  backlineTerritory = targetTerritory,
  attackerCanOccupy,
  defenderCanOccupy,
  attackerManeuverStrength = 0,
  defenderManeuverStrength = 0
}) {
  const relativeAdvantage = resolveRelativeAdvantage(attackerPushPoints, defenderPushPoints);

  if (
    (attackerPushPoints === 0 && defenderPushPoints === 0) ||
    Math.abs(relativeAdvantage) < MINIMUM_ADVANTAGE
  ) {
    return { relativeAdvantage, shift: 0 };
  }

  const advancingSideCanOccupy = relativeAdvantage > 0 ? attackerCanOccupy : defenderCanOccupy;

  if (!advancingSideCanOccupy) {
    return { relativeAdvantage, shift: 0 };
  }

  const advancingRole = relativeAdvantage > 0 ? 'attacker' : 'defender';
  const magnitude = resolveShiftMagnitude({
    maneuverStrength: advancingRole === 'attacker' ? attackerManeuverStrength : defenderManeuverStrength,
    relativeAdvantage,
    operationDepth: resolveOperationDepth(advancingRole, targetTerritory, backlineTerritory)
  });

  return { relativeAdvantage, shift: relativeAdvantage > 0 ? magnitude : -magnitude };
}

function resolveManeuverStrength(stacks) {
  return canonicalizeCombatNumber(stacks.reduce((total, stack) =>
    total + (groundOccupationCategories.has(stack.category)
      ? Number(stack.quantity) * resolveWeaponCombatIndex(stack) : 0), 0));
}

function resolveManeuverPush(groundPoints, stacks) {
  return canonicalizeCombatNumber(Math.min(Math.max(0, groundPoints), resolveManeuverStrength(stacks)));
}

function normalizeDefeatedFront(front, completionReason) {
  if (completionReason === 'mutual_destruction') return 0;
  if (['attacker_forces_destroyed', 'attacker_withdrawal'].includes(completionReason)) return Math.min(0, front);
  if (['defender_forces_destroyed', 'defender_withdrawal'].includes(completionReason)) return Math.max(0, front);
  return front;
}

function clampFrontPosition(position, targetTerritory, backlineTerritory) {
  return Math.max(-backlineTerritory, Math.min(targetTerritory, Math.round(position)));
}

function resolveAttackerConclusionThreshold(targetTerritory) {
  return Math.ceil(targetTerritory * ATTACKER_CONCLUSION_RATIO);
}

function resolveConclusionEligibility(battle) {
  const attackerThreshold = resolveAttackerConclusionThreshold(battle.targetTerritory);

  return {
    attackerThreshold,
    defenderThreshold: -1,
    canAttackerConclude: battle.frontPosition >= attackerThreshold,
    canDefenderConclude: battle.frontPosition <= -1
  };
}

function resolveBattleOutcome(frontPosition) {
  if (frontPosition > 0) {
    return 'attacker_gain';
  }

  if (frontPosition < 0) {
    return 'defender_gain';
  }

  return 'draw';
}

function resolveTerritorySettlement(frontPosition) {
  const outcome = resolveBattleOutcome(frontPosition);

  if (outcome === 'attacker_gain') {
    return { outcome, gainingRole: 'attacker', losingRole: 'defender', amount: frontPosition };
  }

  if (outcome === 'defender_gain') {
    return { outcome, gainingRole: 'defender', losingRole: 'attacker', amount: Math.abs(frontPosition) };
  }

  return { outcome, gainingRole: null, losingRole: null, amount: 0 };
}

export {
  resolveManeuverStrength,
  resolveManeuverPush,
  normalizeDefeatedFront,
  ATTACKER_CONCLUSION_RATIO,
  FULL_TEMPO_ADVANTAGE,
  MAXIMUM_SHIFT_RATIO,
  MINIMUM_ADVANTAGE,
  TEMPO_KM2_PER_MANEUVER_POINT,
  resolveTempoFactor,
  canOccupyTerritory,
  clampFrontPosition,
  resolveAttackerConclusionThreshold,
  resolveBattleOutcome,
  resolveConclusionEligibility,
  resolveFrontShift,
  resolveRelativeAdvantage,
  resolveTerritorySettlement
};
