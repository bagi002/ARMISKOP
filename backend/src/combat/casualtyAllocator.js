import { canonicalizeCombatNumber } from './combatCategories.js';
import { createWorkingStacks } from './casualtySelection.js';
import { resolveRoundHealthLossCap } from './combatBalancePolicy.js';
import { spendBalancedFunds } from './balancedCasualtyPolicy.js';

function collectCasualties(workingStacks, destructionLog) {
  const firstOrderByStack = new Map();
  const lossesByKey = new Map();

  for (const entry of destructionLog) {
    const key = `${entry.workingId}-${entry.domain}`;

    if (!firstOrderByStack.has(key)) {
      firstOrderByStack.set(key, entry.order);
    }

    lossesByKey.set(key, (lossesByKey.get(key) ?? 0) + 1);
  }

  const casualties = [];

  for (const stack of workingStacks) {
    for (const domain of ['air', 'ground']) {
      const key = `${stack.workingId}-${domain}`;
      const lostQuantity = lossesByKey.get(key) ?? 0;

      if (lostQuantity === 0) {
        continue;
      }

      casualties.push({
        engagementId: stack.engagementId,
        participantId: stack.participantId,
        stateId: stack.stateId ?? null,
        stateName: stack.stateName,
        armyId: stack.armyId ?? null,
        armyName: stack.armyName,
        groupId: stack.groupId ?? null,
        groupName: stack.groupName,
        isUnContingent: Boolean(stack.isUnContingent),
        stackId: stack.stackId ?? null,
        weaponName: stack.name,
        category: stack.category,
        lostQuantity,
        unitHealth: canonicalizeCombatNumber(stack.health),
        unitPoints: stack.quality,
        pointsLost: canonicalizeCombatNumber(stack.quality * lostQuantity),
        domain,
        destructionOrder: firstOrderByStack.get(key) ?? 0
      });
    }
  }

  return casualties.sort((left, right) => left.destructionOrder - right.destructionOrder);
}

function allocateSideCasualties(targetStacks, { airPoints, groundPoints, healthLossCap = null }) {
  const workingStacks = createWorkingStacks(targetStacks);
  const lossCap = healthLossCap ?? resolveRoundHealthLossCap(workingStacks);
  const funds = { airPoints: Math.max(0, canonicalizeCombatNumber(airPoints)),
    groundPoints: Math.max(0, canonicalizeCombatNumber(groundPoints)) };
  const result = spendBalancedFunds(workingStacks, funds, lossCap);
  return {
    casualties: collectCasualties(workingStacks, result.destructionLog),
    destructionLog: result.destructionLog,
    survivingStacks: workingStacks.filter((stack) => stack.remainingQuantity > 0)
      .map((stack) => ({ ...stack, quantity: stack.remainingQuantity })),
    airPointsSpent: canonicalizeCombatNumber(funds.airPoints - result.remaining.air),
    groundPointsSpent: canonicalizeCombatNumber(funds.groundPoints - result.remaining.ground),
    airPointsExpired: result.remaining.air,
    groundPointsExpired: result.remaining.ground,
    healthLossCap: result.effectiveCap,
    nominalHealthLossCap: lossCap,
    healthLossCapException: result.capException,
    healthLossCapRemaining: result.remainingCap
  };
}
export { allocateSideCasualties };
