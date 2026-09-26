import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { combatCategories } from '../combat/combatCategories.js';
import { resolveSideCombatPoints } from '../combat/combatPointsPolicy.js';
import { createEmptySideLosses } from './simulationWarStatisticsRepository.js';

function summarizeStacksByCategory(stacks) {
  const totals = combatCategories.map((category) => ({
    category,
    label: armyCategoryLabelByValue[category] ?? category,
    quantity: 0,
    attack: 0,
    defense: 0,
    health: 0
  }));
  const totalsByCategory = new Map(totals.map((entry) => [entry.category, entry]));

  for (const stack of stacks) {
    const entry = totalsByCategory.get(stack.category);

    if (!entry) {
      continue;
    }

    const quantity = Number(stack.quantity);
    entry.quantity += quantity;
    entry.attack += quantity * Number(stack.attack);
    entry.defense += quantity * Number(stack.defense);
    entry.health += quantity * Number(stack.health);
  }

  return totals;
}

function normalizeSnapshotStack(snapshot) {
  return {
    stackId: snapshot.stack_id === null ? null : Number(snapshot.stack_id),
    name: snapshot.name,
    category: snapshot.category,
    categoryLabel: armyCategoryLabelByValue[snapshot.category] ?? snapshot.category,
    attack: Number(snapshot.attack),
    defense: Number(snapshot.defense),
    health: Number(snapshot.health),
    initialQuantity: Number(snapshot.initial_quantity)
  };
}

function normalizeRemainingStack(stack) {
  return {
    stackId: stack.stackId,
    name: stack.name,
    category: stack.category,
    categoryLabel: armyCategoryLabelByValue[stack.category] ?? stack.category,
    attack: stack.attack,
    defense: stack.defense,
    health: stack.health,
    quantity: stack.quantity
  };
}

function summarizeLossesByGroup(sideCasualties) {
  const lossesByGroupId = new Map();

  for (const casualty of sideCasualties) {
    if (!lossesByGroupId.has(casualty.groupId)) {
      lossesByGroupId.set(casualty.groupId, { quantity: 0, points: 0 });
    }

    const entry = lossesByGroupId.get(casualty.groupId);
    entry.quantity += casualty.lostQuantity;
    entry.points += casualty.pointsLost;
  }

  return lossesByGroupId;
}

function summarizeSideLosses(sideCasualties) {
  return sideCasualties.reduce((total, casualty) => {
    total.quantity += casualty.lostQuantity;
    total.points += casualty.pointsLost;

    const bucket = total.byCategory[casualty.category];

    if (bucket) {
      bucket.quantity += casualty.lostQuantity;
      bucket.points += casualty.pointsLost;
    }

    return total;
  }, createEmptySideLosses());
}

function buildSideForces({ sideKey, engagements, liveStacks, snapshotsByEngagementId, casualties, opponentStacks, frontPosition = 0 }) {
  const sideEngagements = engagements.filter((engagement) => engagement.side === sideKey);
  const sideStacks = liveStacks.filter((stack) => stack.side === sideKey);
  const sideCasualties = casualties.filter((casualty) => casualty.side === sideKey);
  const lossesByGroupId = summarizeLossesByGroup(sideCasualties);
  const combatPoints = resolveSideCombatPoints(sideStacks, opponentStacks, {
    opponentRole: sideKey === 'attacker' ? 'defender' : 'attacker', frontPosition
  });

  return {
    key: sideKey,
    engagements: sideEngagements.map((engagement) => ({
      ...engagement,
      initialStacks: (snapshotsByEngagementId.get(engagement.id) ?? []).map(normalizeSnapshotStack),
      remainingStacks: sideStacks
        .filter((stack) => stack.engagementId === engagement.id)
        .map(normalizeRemainingStack),
      losses: lossesByGroupId.get(engagement.groupId) ?? { quantity: 0, points: 0 }
    })),
    categoryTotals: summarizeStacksByCategory(sideStacks),
    airPoints: combatPoints.airPoints,
    groundPoints: combatPoints.groundPoints,
    pvoAttackCounted: combatPoints.pvoAttackCounted,
    remainingQuantity: sideStacks.reduce((total, stack) => total + stack.quantity, 0),
    losses: summarizeSideLosses(sideCasualties)
  };
}

export { buildSideForces };
