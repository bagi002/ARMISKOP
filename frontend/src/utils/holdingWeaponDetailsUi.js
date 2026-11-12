import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import {
  resolveAggregatedConditionPercent,
  resolveAggregatedPurchaseYearLabel
} from './holdingWeaponAggregateLabelsUi.js';

function resolveAggregationPart(value) {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value);
}

function resolveFiniteNumber(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return numericValue;
}

const STACK_COMPARISON_DECIMAL_PLACES = 8;
const STACK_DISPLAY_CHARACTERISTIC_TOLERANCE = 5;
const STACK_DISPLAY_PURCHASE_YEAR_TOLERANCE = 1;

function resolveComparableStackNumber(value) {
  return resolveFiniteNumber(value).toFixed(STACK_COMPARISON_DECIMAL_PLACES);
}

function resolveHoldingStackAggregationKey(stack) {
  return [
    resolveAggregationPart(stack.name),
    resolveAggregationPart(stack.category),
    resolveAggregationPart(stack.modernizationLevel),
    resolveAggregationPart(stack.readiness),
    resolveAggregationPart(stack.transitReadyTurn)
  ].join('::');
}

function areStackCharacteristicsWithinDisplayTolerance(leftStack, rightStack) {
  return ['attack', 'defense', 'health'].every((field) => {
    const leftValue = Number(resolveComparableStackNumber(leftStack[field]));
    const rightValue = Number(resolveComparableStackNumber(rightStack[field]));
    return Math.abs(leftValue - rightValue) <= STACK_DISPLAY_CHARACTERISTIC_TOLERANCE;
  });
}

function areStackPurchaseYearsWithinDisplayTolerance(leftStack, rightStack) {
  const leftYear = leftStack.purchaseYear;
  const rightYear = rightStack.purchaseYear;
  const isLeftMissing = leftYear === undefined || leftYear === null || leftYear === '';
  const isRightMissing = rightYear === undefined || rightYear === null || rightYear === '';

  if (isLeftMissing || isRightMissing) {
    return isLeftMissing && isRightMissing;
  }

  const numericLeftYear = Number(leftYear);
  const numericRightYear = Number(rightYear);

  if (!Number.isFinite(numericLeftYear) || !Number.isFinite(numericRightYear)) {
    return String(leftYear) === String(rightYear);
  }

  return Math.abs(numericLeftYear - numericRightYear) <= STACK_DISPLAY_PURCHASE_YEAR_TOLERANCE;
}

function areStacksWithinDisplayTolerance(leftStack, rightStack) {
  return areStackCharacteristicsWithinDisplayTolerance(leftStack, rightStack)
    && areStackPurchaseYearsWithinDisplayTolerance(leftStack, rightStack);
}

function buildHoldingDisplayStack(bucket, key) {
  const sourceGroupCount = bucket.sourceGroupIds.size;
  const isHoldingAggregated = bucket.sourceStacks.length > 1 || sourceGroupCount > 1;
  const representativeStack = bucket.sourceStacks[0];
  const representativeAttack = resolveFiniteNumber(representativeStack.attack);
  const representativeDefense = resolveFiniteNumber(representativeStack.defense);
  const representativeHealth = resolveFiniteNumber(representativeStack.health);
  const representativeUnitPoints = resolveFiniteNumber(representativeStack.unitPoints)
    || resolveWeaponUnitPoints({ attack: representativeAttack, defense: representativeDefense, health: representativeHealth });
  const representativeTotalPoints =
    resolveFiniteNumber(representativeStack.totalPoints) ||
    representativeUnitPoints * resolveFiniteNumber(representativeStack.quantity);
  const normalizedRepresentativeStack = {
    ...representativeStack,
    attack: representativeAttack,
    defense: representativeDefense,
    health: representativeHealth,
    unitPoints: representativeUnitPoints,
    totalPoints: representativeTotalPoints
  };
  const normalizedSourceStacks = bucket.sourceStacks.map((stack) => ({
    id: Number(stack.id),
    groupId: Number(stack.groupId),
    quantity: Number(stack.quantity ?? 0),
    price: Number(stack.price ?? 0),
    modernizationUnitCost: stack.modernizationUnitCost
  }));

  if (!isHoldingAggregated) {
    return {
      ...normalizedRepresentativeStack,
      actionStack: normalizedRepresentativeStack,
      isHoldingAggregated: false,
      sourceGroupCount: 1,
      sourceStacks: normalizedSourceStacks
    };
  }

  const aggregatedTotalPoints = bucket.sourceStacks.reduce((sum, stack) => {
    const stackTotalPoints = resolveFiniteNumber(stack.totalPoints);

    if (stackTotalPoints > 0) {
      return sum + stackTotalPoints;
    }

    const stackQuantity = resolveFiniteNumber(stack.quantity);
    const stackUnitPoints = resolveFiniteNumber(stack.unitPoints);
    return sum + stackUnitPoints * stackQuantity;
  }, 0);

  return {
    id: `stack-aggregate-${key}`,
    name: normalizedRepresentativeStack.name,
    category: normalizedRepresentativeStack.category,
    categoryLabel: normalizedRepresentativeStack.categoryLabel,
    quantity: bucket.quantity,
    attack: normalizedRepresentativeStack.attack,
    defense: normalizedRepresentativeStack.defense,
    health: normalizedRepresentativeStack.health,
    price: normalizedRepresentativeStack.price,
    purchaseYear: normalizedRepresentativeStack.purchaseYear,
    purchaseYearLabel: resolveAggregatedPurchaseYearLabel(bucket.sourceStacks),
    conditionPercent: resolveAggregatedConditionPercent(bucket.sourceStacks),
    modernizationLevel: normalizedRepresentativeStack.modernizationLevel,
    unitPoints: normalizedRepresentativeStack.unitPoints,
    totalPoints: aggregatedTotalPoints || normalizedRepresentativeStack.unitPoints * bucket.quantity,
    groupId: normalizedRepresentativeStack.groupId,
    readiness: normalizedRepresentativeStack.readiness,
    transitKind: normalizedRepresentativeStack.transitKind ?? null,
    transitReadyTurn: normalizedRepresentativeStack.transitReadyTurn ?? null,
    upkeepPerTurn: bucket.sourceStacks.reduce((sum, stack) => sum + resolveFiniteNumber(stack.upkeepPerTurn), 0),
    actionStack: null,
    isHoldingAggregated: true,
    sourceGroupCount,
    sourceStacks: normalizedSourceStacks
  };
}

function resolveAggregatedDetailStacks(stacks) {
  const bucketsByIdentityKey = new Map();
  const orderedBuckets = [];

  for (const stack of stacks) {
    const identityKey = resolveHoldingStackAggregationKey(stack);
    const identityBuckets = bucketsByIdentityKey.get(identityKey) ?? [];
    let bucket = identityBuckets.find((candidateBucket) =>
      candidateBucket.sourceStacks.every((sourceStack) =>
        areStacksWithinDisplayTolerance(sourceStack, stack)
      )
    );

    if (!bucket) {
      bucket = {
        key: `${identityKey}::display-bucket-${identityBuckets.length}`,
        quantity: 0,
        sourceStacks: [],
        sourceGroupIds: new Set()
      };
      identityBuckets.push(bucket);
      bucketsByIdentityKey.set(identityKey, identityBuckets);
      orderedBuckets.push(bucket);
    }

    bucket.quantity += Number(stack.quantity ?? 0);
    bucket.sourceStacks.push(stack);
    bucket.sourceGroupIds.add(Number(stack.groupId));
  }

  return orderedBuckets.map((bucket) => buildHoldingDisplayStack(bucket, bucket.key));
}

export {
  areStackCharacteristicsWithinDisplayTolerance,
  areStackPurchaseYearsWithinDisplayTolerance,
  areStacksWithinDisplayTolerance,
  resolveAggregatedDetailStacks,
  resolveAggregatedPurchaseYearLabel,
  resolveComparableStackNumber,
  resolveHoldingStackAggregationKey
};
