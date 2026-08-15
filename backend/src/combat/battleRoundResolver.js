import { allocateSideCasualties } from './casualtyAllocator.js';
import { resolveRoundCombatPoints } from './combatPointsPolicy.js';
import { canOccupyTerritory, clampFrontPosition, resolveFrontShift } from './territoryPolicy.js';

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

  if (frontPosition >= battle.targetTerritory) {
    return 'target_territory_taken';
  }

  if (frontPosition <= -battle.backlineTerritory) {
    return 'backline_territory_lost';
  }

  return null;
}

function resolveBattleRound({ battle, attackerStacks, defenderStacks }) {
  const points = resolveRoundCombatPoints(attackerStacks, defenderStacks);
  const defenderLosses = allocateSideCasualties(defenderStacks, {
    airPoints: points.attacker.airPoints,
    groundPoints: points.attacker.groundPoints
  });
  const attackerLosses = allocateSideCasualties(attackerStacks, {
    airPoints: points.defender.airPoints,
    groundPoints: points.defender.groundPoints
  });

  const { relativeAdvantage, shift } = resolveFrontShift({
    attackerGroundPoints: points.attacker.groundPoints,
    defenderGroundPoints: points.defender.groundPoints,
    targetTerritory: battle.targetTerritory,
    attackerCanOccupy: canOccupyTerritory(attackerLosses.survivingStacks),
    defenderCanOccupy: canOccupyTerritory(defenderLosses.survivingStacks)
  });

  const frontPositionBefore = battle.frontPosition;
  const frontPositionAfter = clampFrontPosition(
    frontPositionBefore + shift,
    battle.targetTerritory,
    battle.backlineTerritory
  );
  const attackerWiped = attackerLosses.survivingStacks.length === 0;
  const defenderWiped = defenderLosses.survivingStacks.length === 0;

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
    relativeAdvantage,
    frontShift: shift,
    frontPositionBefore,
    frontPositionAfter,
    completionReason: resolveAutomaticCompletion({
      frontPosition: frontPositionAfter,
      battle,
      attackerWiped,
      defenderWiped
    })
  };
}

export { resolveBattleRound };
