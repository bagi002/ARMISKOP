import { resolveSubtreeGroupIds } from './armyWeaponTreeUi';

function resolveGroupConversionContext(index, stacks, group) {
  if (!group) {
    return { directStacks: [], subtreeStacks: [], descendantGroupCount: 0, subtreeWeaponCount: 0 };
  }

  const safeStacks = Array.isArray(stacks) ? stacks : [];
  const subtreeGroupIds = resolveSubtreeGroupIds(index.childrenByParent, group.id);
  const directStacks = safeStacks.filter((stack) => Number(stack.groupId) === Number(group.id));
  const subtreeStacks = safeStacks.filter((stack) => subtreeGroupIds.has(Number(stack.groupId)));

  return {
    directStacks,
    subtreeStacks,
    descendantGroupCount: subtreeGroupIds.size - 1,
    subtreeWeaponCount: subtreeStacks.reduce((sum, stack) => sum + Number(stack.quantity ?? 0), 0)
  };
}

function createConversionUnitDraft(name) {
  return { name, quantitiesByStackId: {} };
}

function createGroupConversionDraft(nodeName) {
  return {
    units: [createConversionUnitDraft(`${nodeName} - 1. jedinica`), createConversionUnitDraft(`${nodeName} - 2. jedinica`)]
  };
}

function resolveEvenQuantities(totalQuantity, unitCount) {
  const normalizedTotal = Number(totalQuantity);

  if (unitCount <= 0 || !Number.isFinite(normalizedTotal) || normalizedTotal <= 0) {
    return new Array(Math.max(unitCount, 0)).fill(0);
  }

  const baseQuantity = Math.floor(normalizedTotal / unitCount);
  let remainder = normalizedTotal % unitCount;

  return new Array(unitCount).fill(0).map(() => {
    const quantity = baseQuantity + (remainder > 0 ? 1 : 0);
    remainder = Math.max(remainder - 1, 0);
    return quantity;
  });
}

function applyEvenConversionDistribution(units, stacks) {
  return units.map((unit, unitIndex) => {
    const quantitiesByStackId = {};

    for (const stack of stacks) {
      quantitiesByStackId[stack.id] = resolveEvenQuantities(stack.quantity, units.length)[unitIndex];
    }

    return { ...unit, quantitiesByStackId };
  });
}

function resolveAssignedQuantity(units, stackId) {
  return units.reduce((sum, unit) => sum + Number(unit.quantitiesByStackId?.[stackId] ?? 0), 0);
}

function resolveConversionDistributionSummary(units, stacks) {
  return stacks.map((stack) => {
    const assignedQuantity = resolveAssignedQuantity(units, stack.id);

    return {
      stackId: stack.id,
      name: stack.name,
      totalQuantity: Number(stack.quantity ?? 0),
      assignedQuantity,
      remainingQuantity: Number(stack.quantity ?? 0) - assignedQuantity
    };
  });
}

function validateGroupConversionDraft(units, stacks) {
  if (stacks.length > 0 && units.length === 0) {
    return 'Jedinica sa naoruzanjem mora dobiti bar jednu novu jedinicu za raspodelu.';
  }

  const normalizedNames = new Set();

  for (const unit of units) {
    const name = unit.name?.trim();

    if (!name) {
      return 'Svaka nova jedinica mora imati naziv.';
    }

    const nameKey = name.toLocaleLowerCase('sr-Latn');

    if (normalizedNames.has(nameKey)) {
      return `Naziv nove jedinice "${name}" se ponavlja.`;
    }

    normalizedNames.add(nameKey);
  }

  for (const summary of resolveConversionDistributionSummary(units, stacks)) {
    if (summary.remainingQuantity !== 0) {
      return `Naoruzanje "${summary.name}" mora biti u celosti rasporedjeno (rasporedjeno ${summary.assignedQuantity} od ${summary.totalQuantity}).`;
    }
  }

  return '';
}

function buildGroupConversionPayload(units) {
  return {
    targetType: 'holding',
    units: units.map((unit) => ({
      name: unit.name?.trim(),
      stacks: Object.entries(unit.quantitiesByStackId ?? {})
        .map(([stackId, quantity]) => ({ stackId: Number(stackId), quantity: Number(quantity) }))
        .filter((allocation) => Number.isInteger(allocation.quantity) && allocation.quantity > 0)
    }))
  };
}

export {
  applyEvenConversionDistribution,
  buildGroupConversionPayload,
  createConversionUnitDraft,
  createGroupConversionDraft,
  resolveConversionDistributionSummary,
  resolveGroupConversionContext,
  validateGroupConversionDraft
};
