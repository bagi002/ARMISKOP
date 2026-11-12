import { allocateSideCasualties } from './casualtyAllocator.js';
import { canonicalizeCombatNumber } from './combatCategories.js';
import {
  normalizeCarriedDamage,
  resolveCarriedDamageAfterRound,
  COMBAT_RULESET_VERSION
} from './combatBalancePolicy.js';
import { resolveRoundCombatPoints } from './combatPointsPolicy.js';
import { applySideFortune, resolveRoundFortune } from './combatFortunePolicy.js';
import { canOccupyTerritory, clampFrontPosition, resolveFrontShift, resolveManeuverStrength, resolveManeuverPush, normalizeDefeatedFront } from './territoryPolicy.js';

function resolveAutomaticCompletion({ frontPosition, battle, attackerWiped, defenderWiped }) {
  if (attackerWiped && defenderWiped) {
    return 'mutual_destruction';
  }

  if (attackerWiped) {
    return 'attacker_forces_destroyed';
  }

  if (defenderWiped) {
    return 'defender_forces_destroyed';
  }

  // Bitka susreta (REQ-SW-354) nema front: kraj odredjuju pragovi snage posle runde.
  if (battle.mode === 'contact') {
    return null;
  }

  if (frontPosition >= battle.targetTerritory) {
    return 'target_territory_taken';
  }

  if (frontPosition <= -battle.backlineTerritory) {
    return 'backline_territory_lost';
  }

  return null;
}

function resolveBattleRound({ battle, attackerStacks, defenderStacks }) {
  const nominalPoints = resolveRoundCombatPoints(attackerStacks, defenderStacks, battle);
  const fortune = resolveRoundFortune(battle);
  const points = {
    attacker: applySideFortune(nominalPoints.attacker, fortune.attacker),
    defender: applySideFortune(nominalPoints.defender, fortune.defender)
  };
  const carryIn = normalizeCarriedDamage(battle.carriedDamage);
  const defenderLosses = allocateSideCasualties(defenderStacks, {
    airPoints: canonicalizeCombatNumber(points.attacker.airPoints + carryIn.attacker.air),
    groundPoints: canonicalizeCombatNumber(points.attacker.groundPoints + carryIn.attacker.ground)
  });
  const attackerLosses = allocateSideCasualties(attackerStacks, {
    airPoints: canonicalizeCombatNumber(points.defender.airPoints + carryIn.defender.air),
    groundPoints: canonicalizeCombatNumber(points.defender.groundPoints + carryIn.defender.ground)
  });
  const carryOut = {
    attacker: resolveCarriedDamageAfterRound(defenderLosses),
    defender: resolveCarriedDamageAfterRound(attackerLosses)
  };

  const frontShift = resolveFrontShift({
    attackerPushPoints: resolveManeuverPush(points.attacker.groundPoints, attackerLosses.survivingStacks),
    defenderPushPoints: resolveManeuverPush(points.defender.groundPoints, defenderLosses.survivingStacks),
    attackerManeuverStrength: resolveManeuverStrength(attackerLosses.survivingStacks),
    defenderManeuverStrength: resolveManeuverStrength(defenderLosses.survivingStacks),
    targetTerritory: battle.targetTerritory,
    backlineTerritory: battle.backlineTerritory,
    attackerCanOccupy: canOccupyTerritory(attackerLosses.survivingStacks),
    defenderCanOccupy: canOccupyTerritory(defenderLosses.survivingStacks)
  });
  const { relativeAdvantage } = frontShift;
  const shift = battle.mode === 'contact' ? 0 : frontShift.shift;

  const frontPositionBefore = battle.frontPosition;
  let frontPositionAfter = clampFrontPosition(
    frontPositionBefore + shift,
    battle.targetTerritory,
    battle.backlineTerritory
  );
  const attackerWiped = attackerLosses.survivingStacks.length === 0;
  const defenderWiped = defenderLosses.survivingStacks.length === 0;

  const completionReason = resolveAutomaticCompletion({ frontPosition: frontPositionAfter, battle, attackerWiped, defenderWiped });
  frontPositionAfter = normalizeDefeatedFront(frontPositionAfter, completionReason);
  return {
    attacker: {
      combatPoints: points.attacker,
      losses: attackerLosses,
      survivingStacks: attackerLosses.survivingStacks,
      wiped: attackerWiped
    },
    defender: {
      combatPoints: points.defender,
      losses: defenderLosses,
      survivingStacks: defenderLosses.survivingStacks,
      wiped: defenderWiped
    },
    balance: {
      rulesetVersion: COMBAT_RULESET_VERSION,
      fortune,
      attackerNominalHealthLossCap: attackerLosses.nominalHealthLossCap,
      defenderNominalHealthLossCap: defenderLosses.nominalHealthLossCap,
      attackerCapException: attackerLosses.healthLossCapException,
      defenderCapException: defenderLosses.healthLossCapException,
      push: {
        attacker: resolveManeuverPush(points.attacker.groundPoints, attackerLosses.survivingStacks),
        defender: resolveManeuverPush(points.defender.groundPoints, defenderLosses.survivingStacks)
      },
      carryIn,
      carryOut,
      attackerHealthLossCap: attackerLosses.healthLossCap,
      defenderHealthLossCap: defenderLosses.healthLossCap
    },
    relativeAdvantage,
    frontShift: frontPositionAfter - frontPositionBefore,
    frontPositionBefore,
    frontPositionAfter,
    completionReason
  };
}

export { resolveAutomaticCompletion, resolveBattleRound };
