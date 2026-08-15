import { airTargetPriorities, canonicalizeCombatNumber, groundFundTargetCategories } from './combatCategories.js';
import { countUnitAvailability, createWorkingStacks, groupStacksByUnit, selectTargetUnit } from './casualtySelection.js';

function spendFundOnCategorySet(workingStacks, allowedCategories, remainingPoints, context) {
  const units = groupStacksByUnit(workingStacks, allowedCategories);
  const initialAvailability = new Map(units.map((unit) => [unit.key, countUnitAvailability(unit)]));
  const totalAvailable = [...initialAvailability.values()].reduce((total, count) => total + count, 0);

  if (totalAvailable === 0) {
    return { remainingPoints, exhausted: true, blocked: false };
  }

  const lostByUnit = new Map(units.map((unit) => [unit.key, 0]));
  let points = remainingPoints;

  while (true) {
    const selection = selectTargetUnit(units, points, lostByUnit, initialAvailability);

    if (!selection) {
      const stillAvailable = units.some((unit) => countUnitAvailability(unit) > 0);
      return { remainingPoints: points, exhausted: !stillAvailable, blocked: stillAvailable };
    }

    const { unit, stack } = selection;
    points = canonicalizeCombatNumber(points - stack.health);
    stack.remainingQuantity -= 1;
    stack.lostQuantity += 1;
    lostByUnit.set(unit.key, (lostByUnit.get(unit.key) ?? 0) + 1);

    context.destructionLog.push({
      order: context.nextOrder(),
      domain: context.domain,
      workingId: stack.workingId,
      unitKey: unit.key,
      groupId: stack.groupId ?? null,
      groupName: stack.groupName,
      armyId: stack.armyId ?? null,
      stackId: stack.stackId ?? null,
      weaponName: stack.name,
      category: stack.category,
      health: canonicalizeCombatNumber(stack.health),
      quality: stack.quality,
      pointsRemainingAfter: points
    });
  }
}

function spendAirFund(workingStacks, airPoints, context) {
  let remainingPoints = canonicalizeCombatNumber(airPoints);

  for (const priorityCategories of airTargetPriorities) {
    if (remainingPoints <= 0) {
      break;
    }

    const result = spendFundOnCategorySet(workingStacks, new Set(priorityCategories), remainingPoints, context);
    remainingPoints = result.remainingPoints;

    if (result.blocked) {
      break;
    }
  }

  return remainingPoints;
}

function spendGroundFund(workingStacks, groundPoints, context) {
  const remainingPoints = canonicalizeCombatNumber(groundPoints);

  if (remainingPoints <= 0) {
    return remainingPoints;
  }

  return spendFundOnCategorySet(workingStacks, groundFundTargetCategories, remainingPoints, context).remainingPoints;
}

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

function allocateSideCasualties(targetStacks, { airPoints, groundPoints }) {
  const workingStacks = createWorkingStacks(targetStacks);
  const destructionLog = [];
  let orderCounter = 0;
  const context = {
    destructionLog,
    domain: 'air',
    nextOrder: () => {
      orderCounter += 1;
      return orderCounter;
    }
  };

  const airExpired = spendAirFund(workingStacks, airPoints, context);
  context.domain = 'ground';
  const groundExpired = spendGroundFund(workingStacks, groundPoints, context);

  return {
    casualties: collectCasualties(workingStacks, destructionLog),
    destructionLog,
    survivingStacks: workingStacks
      .filter((stack) => stack.remainingQuantity > 0)
      .map((stack) => ({ ...stack, quantity: stack.remainingQuantity })),
    airPointsSpent: canonicalizeCombatNumber(canonicalizeCombatNumber(airPoints) - airExpired),
    groundPointsSpent: canonicalizeCombatNumber(canonicalizeCombatNumber(groundPoints) - groundExpired),
    airPointsExpired: airExpired,
    groundPointsExpired: groundExpired
  };
}

export { allocateSideCasualties };
