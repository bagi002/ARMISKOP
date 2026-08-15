import { canonicalizeCombatNumber, countCategoryQuantity, groundOccupationCategories } from './combatCategories.js';

const MINIMUM_ADVANTAGE = 0.05;
const MAXIMUM_SHIFT_RATIO = 0.25;
const ATTACKER_CONCLUSION_RATIO = 0.5;

function resolveRelativeAdvantage(attackerGroundPoints, defenderGroundPoints) {
  const denominator = Math.max(attackerGroundPoints, defenderGroundPoints, 1);

  return canonicalizeCombatNumber((attackerGroundPoints - defenderGroundPoints) / denominator);
}

function canOccupyTerritory(survivingStacks) {
  return countCategoryQuantity(survivingStacks, groundOccupationCategories) > 0;
}

function resolveFrontShift({
  attackerGroundPoints,
  defenderGroundPoints,
  targetTerritory,
  attackerCanOccupy,
  defenderCanOccupy
}) {
  const relativeAdvantage = resolveRelativeAdvantage(attackerGroundPoints, defenderGroundPoints);

  if (
    (attackerGroundPoints === 0 && defenderGroundPoints === 0) ||
    Math.abs(relativeAdvantage) < MINIMUM_ADVANTAGE
  ) {
    return { relativeAdvantage, shift: 0 };
  }

  const advancingSideCanOccupy = relativeAdvantage > 0 ? attackerCanOccupy : defenderCanOccupy;

  if (!advancingSideCanOccupy) {
    return { relativeAdvantage, shift: 0 };
  }

  const magnitude = Math.max(1, Math.round(targetTerritory * Math.min(MAXIMUM_SHIFT_RATIO, Math.abs(relativeAdvantage))));

  return { relativeAdvantage, shift: relativeAdvantage > 0 ? magnitude : -magnitude };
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
  ATTACKER_CONCLUSION_RATIO,
  MAXIMUM_SHIFT_RATIO,
  MINIMUM_ADVANTAGE,
  canOccupyTerritory,
  clampFrontPosition,
  resolveAttackerConclusionThreshold,
  resolveBattleOutcome,
  resolveConclusionEligibility,
  resolveFrontShift,
  resolveRelativeAdvantage,
  resolveTerritorySettlement
};
