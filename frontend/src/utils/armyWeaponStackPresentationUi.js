import { resolveWeaponUnitPoints } from '../../../shared/weapons/weaponPoints.js';
import { normalizeSearchTerm } from './armyCommandCenterUi';
import { resolveStackCategoryLabel } from './simulationArmyDetailsUi';

const MAX_MODERNIZATION_LEVEL = 3;

function resolveFiniteNumber(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return numericValue;
}

function resolveStackUnitPoints(stack) {
  const normalizedUnitPoints = resolveFiniteNumber(stack.unitPoints);

  if (normalizedUnitPoints > 0) {
    return normalizedUnitPoints;
  }

  return resolveWeaponUnitPoints({
    attack: resolveFiniteNumber(stack.attack),
    defense: resolveFiniteNumber(stack.defense),
    health: resolveFiniteNumber(stack.health)
  });
}

function resolveStackTotalPoints(stack) {
  const normalizedTotalPoints = resolveFiniteNumber(stack.totalPoints);

  if (normalizedTotalPoints > 0) {
    return normalizedTotalPoints;
  }

  return resolveStackUnitPoints(stack) * resolveFiniteNumber(stack.quantity);
}

function resolveStackLocationLabel(stack, groupNameById) {
  const sourceGroupCount = Number(stack.sourceGroupCount ?? 0);

  if (stack.isHoldingAggregated && sourceGroupCount > 1) {
    return `Podstablo grupe (${sourceGroupCount.toLocaleString('sr-RS')} jedinica)`;
  }

  return groupNameById.get(stack.groupId) ?? `Grupa #${stack.groupId}`;
}

function resolvePurchaseYearLabel(purchaseYear) {
  const numericYear = Number(purchaseYear);

  if (Number.isInteger(numericYear) && numericYear > 0) {
    return numericYear.toLocaleString('sr-RS');
  }

  return 'N/A';
}

function resolveConditionLabel(conditionPercent) {
  const percent = Number(conditionPercent);
  return Number.isFinite(percent) && percent > 0 ? `${Math.round(percent)}%` : 'N/A';
}

function resolveModernizationPips(modernizationLevel) {
  const level = Math.max(0, Math.min(MAX_MODERNIZATION_LEVEL, Number(modernizationLevel ?? 0)));

  return Array.from({ length: MAX_MODERNIZATION_LEVEL }, (_unused, index) => index < level);
}

// Objedinjeni red ostaje kada je bar jedan njegov izvor za obnovu, i kada prosjek stanja to krije.
function filterRenewalStacks(stacks, renewalIds) {
  return stacks.filter((stack) => (stack.sourceStacks ?? [stack]).some(({ id }) => renewalIds.has(Number(id))));
}

function filterStacksBySearchTerm(stacks, searchTerm) {
  const normalizedTerm = normalizeSearchTerm(searchTerm);

  if (!normalizedTerm) {
    return stacks;
  }

  return stacks.filter((stack) => {
    const nameMatch = normalizeSearchTerm(stack.name).includes(normalizedTerm);
    const categoryMatch = normalizeSearchTerm(resolveStackCategoryLabel(stack)).includes(normalizedTerm);
    return nameMatch || categoryMatch;
  });
}

function resolveStackSortValue(stack, sortKey) {
  switch (sortKey) {
    case 'name':
      return String(stack.name ?? '');
    case 'quantity':
      return resolveFiniteNumber(stack.quantity);
    case 'attack':
      return resolveFiniteNumber(stack.attack);
    case 'defense':
      return resolveFiniteNumber(stack.defense);
    case 'health':
      return resolveFiniteNumber(stack.health);
    case 'unitPoints':
      return resolveStackUnitPoints(stack);
    case 'purchaseYear':
      return resolveFiniteNumber(stack.purchaseYear);
    case 'conditionPercent':
      return resolveFiniteNumber(stack.conditionPercent);
    case 'modernizationLevel':
      return resolveFiniteNumber(stack.modernizationLevel);
    case 'totalPoints':
    default:
      return resolveStackTotalPoints(stack);
  }
}

function sortStacks(stacks, sortConfig) {
  const directionFactor = sortConfig.direction === 'asc' ? 1 : -1;

  return [...stacks].sort((left, right) => {
    const leftValue = resolveStackSortValue(left, sortConfig.key);
    const rightValue = resolveStackSortValue(right, sortConfig.key);

    if (typeof leftValue === 'string' || typeof rightValue === 'string') {
      return String(leftValue).localeCompare(String(rightValue), 'sr') * directionFactor;
    }

    return (leftValue - rightValue) * directionFactor;
  });
}

function resolveMaxStackQuantity(stacks) {
  return stacks.reduce((maxQuantity, stack) => Math.max(maxQuantity, resolveFiniteNumber(stack.quantity)), 0);
}

function resolveCategoryTotals(categoryStacks) {
  return categoryStacks.reduce(
    (totals, stack) => ({
      quantity: totals.quantity + resolveFiniteNumber(stack.quantity),
      points: totals.points + resolveStackTotalPoints(stack)
    }),
    { quantity: 0, points: 0 }
  );
}

export {
  MAX_MODERNIZATION_LEVEL,
  filterRenewalStacks,
  filterStacksBySearchTerm,
  resolveCategoryTotals,
  resolveConditionLabel,
  resolveMaxStackQuantity,
  resolveModernizationPips,
  resolvePurchaseYearLabel,
  resolveStackLocationLabel,
  resolveStackTotalPoints,
  resolveStackUnitPoints,
  sortStacks
};
