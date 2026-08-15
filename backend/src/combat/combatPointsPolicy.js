import {
  AIRCRAFT,
  ARMORED_VEHICLES,
  ARTILLERY,
  HELICOPTERS,
  PVO,
  TANKS,
  airDetectionCategories,
  canonicalizeCombatNumber,
  countCategoryQuantity,
  summarizeCategoryTotals
} from './combatCategories.js';

function resolveAirPoints(attackerTotals, defenderTotals, defenderHasAirAssets) {
  const pvoContribution = defenderHasAirAssets ? attackerTotals[PVO].attack : 0;
  const rawPoints =
    attackerTotals[AIRCRAFT].attack +
    pvoContribution -
    defenderTotals[PVO].defense -
    defenderTotals[AIRCRAFT].defense;

  return {
    points: Math.max(0, canonicalizeCombatNumber(rawPoints)),
    pvoContribution: canonicalizeCombatNumber(pvoContribution),
    pvoCounted: defenderHasAirAssets
  };
}

function resolveGroundPoints(attackerTotals, defenderTotals) {
  const rawPoints =
    attackerTotals[ARTILLERY].attack +
    attackerTotals[ARMORED_VEHICLES].attack +
    attackerTotals[TANKS].attack +
    attackerTotals[HELICOPTERS].attack -
    defenderTotals[ARTILLERY].defense -
    defenderTotals[ARMORED_VEHICLES].defense -
    defenderTotals[TANKS].defense -
    defenderTotals[HELICOPTERS].defense;

  return Math.max(0, canonicalizeCombatNumber(rawPoints));
}

function resolveSideCombatPoints(sideStacks, opponentStacks) {
  const sideTotals = summarizeCategoryTotals(sideStacks);
  const opponentTotals = summarizeCategoryTotals(opponentStacks);
  const opponentHasAirAssets = countCategoryQuantity(opponentStacks, airDetectionCategories) > 0;
  const air = resolveAirPoints(sideTotals, opponentTotals, opponentHasAirAssets);

  return {
    categoryTotals: sideTotals,
    airPoints: air.points,
    groundPoints: resolveGroundPoints(sideTotals, opponentTotals),
    pvoAttackCounted: air.pvoCounted,
    pvoAttackContribution: air.pvoContribution
  };
}

function resolveRoundCombatPoints(attackerStacks, defenderStacks) {
  return {
    attacker: resolveSideCombatPoints(attackerStacks, defenderStacks),
    defender: resolveSideCombatPoints(defenderStacks, attackerStacks)
  };
}

export { resolveRoundCombatPoints, resolveSideCombatPoints };
