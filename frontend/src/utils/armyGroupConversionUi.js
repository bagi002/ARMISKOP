import { resolveSubtreeGroupIds } from './armyWeaponTreeUi';
import { DEFAULT_UNIT_TYPE, validateUnitStaffing } from './armyUnitStaffingUi';
import { findCapacityViolations, planConversionDistribution } from '../../../shared/weapons/unitConversionPolicy.js';
import { armyCategoryLabels } from './simulationArmyDetailsUi';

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

function createConversionUnitDraft(name = '', unitType = DEFAULT_UNIT_TYPE) {
  return { name, unitType, personnel: '', quantitiesByStackId: {} };
}

function createGroupConversionDraft(unitType = DEFAULT_UNIT_TYPE) {
  return { units: [createConversionUnitDraft('', unitType), createConversionUnitDraft('', unitType)] };
}

// Ljudi izvorne jedinice dijele se novim jedinicama; zbir ne smije biti manji, visak se regrutuje (REQ-SW-514).
function applyEvenPersonnelSplit(units, totalPersonnel) {
  const shares = resolveEvenQuantities(totalPersonnel, units.length);
  return units.map((unit, index) => ({ ...unit, personnel: String(shares[index] ?? 0) }));
}

function resolvePersonnelSplitSum(units) {
  return units.reduce((sum, unit) => sum + (Number(unit.personnel) || 0), 0);
}

function validatePersonnelSplit(units, sourcePersonnel) {
  if (sourcePersonnel <= 0) return '';
  for (const unit of units) {
    const error = validateUnitStaffing(unit, `Jedinica "${unit.name?.trim() || '?'}"`);
    if (error) return error;
  }
  const sum = resolvePersonnelSplitSum(units);
  if (units.length > 0 && sum < sourcePersonnel) {
    return `Zbir ljudi novih jedinica (${sum}) ne smije biti manji od broja ljudi jedinice (${sourcePersonnel}).`;
  }
  return '';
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

// Raspodjela do formacijske tablice svake nove jedinice; ono sto ne stane ostaje za Rezervu (REQ-SW-342).
function applyEvenConversionDistribution(units, stacks) {
  const { allocations } = planConversionDistribution(stacks, units);
  return units.map((unit, unitIndex) => {
    const quantitiesByStackId = {};
    for (const stack of stacks) quantitiesByStackId[stack.id] = allocations[unitIndex]?.[stack.id] ?? 0;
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

const CATEGORY_LABEL = Object.fromEntries(armyCategoryLabels.map((entry) => [entry.value, entry.label]));

// unitLabels: nazivi novih jedinica za poruku (upisani ili po sablonu).
function validateGroupConversionDraft(units, stacks, unitLabels = []) {
  if (stacks.length > 0 && units.length === 0) {
    return 'Jedinica sa naoružanjem mora dobiti bar jednu novu jedinicu za raspodjelu.';
  }

  const normalizedNames = new Set();

  for (const unit of units) {
    const name = unit.name?.trim();

    // Prazan naziv = naziv po sablonu (REQ-SW-330).
    if (!name) {
      continue;
    }

    const nameKey = name.toLocaleLowerCase('sr-Latn');

    if (normalizedNames.has(nameKey)) {
      return `Naziv nove jedinice "${name}" se ponavlja.`;
    }

    normalizedNames.add(nameKey);
  }

  for (const summary of resolveConversionDistributionSummary(units, stacks)) {
    if (summary.remainingQuantity < 0) {
      return `Naoružanje "${summary.name}" je raspoređeno preko količine (${summary.assignedQuantity} od ${summary.totalQuantity}).`;
    }
  }

  const [violation] = findCapacityViolations(stacks, units, units.map((unit) => unit.quantitiesByStackId ?? {}));
  if (violation) {
    const label = unitLabels[violation.unitIndex] || `Jedinica #${violation.unitIndex + 1}`;
    return `${label}: ${CATEGORY_LABEL[violation.category] ?? violation.category} ${violation.assigned}, a formacijska tablica dozvoljava ${violation.maximum}. `
      + 'Smanji količinu (višak ostaje za Rezervu) ili klikni "Rasporedi po tablici".';
  }

  return '';
}

function buildGroupConversionPayload(units) {
  return {
    targetType: 'holding',
    units: units.map((unit) => ({
      name: unit.name?.trim(),
      unitType: unit.unitType,
      personnel: unit.personnel,
      stacks: Object.entries(unit.quantitiesByStackId ?? {})
        .map(([stackId, quantity]) => ({ stackId: Number(stackId), quantity: Number(quantity) }))
        .filter((allocation) => Number.isInteger(allocation.quantity) && allocation.quantity > 0)
    }))
  };
}

export {
  applyEvenConversionDistribution,
  applyEvenPersonnelSplit,
  resolvePersonnelSplitSum,
  validatePersonnelSplit,
  buildGroupConversionPayload,
  createConversionUnitDraft,
  createGroupConversionDraft,
  resolveConversionDistributionSummary,
  resolveGroupConversionContext,
  validateGroupConversionDraft
};
