import { useEffect, useMemo, useState } from 'react';
import { resolveDescendantUnitGroups, resolveEvenDistributionPlan } from '../utils/armyWeaponTreeUi';
import {
  createBalancedCategoryPlan,
  createCapacityDistributionPlan,
  createLowPointsDistributionPlan,
  createZeroDistributionPlan,
  resolveUnitCategoryQuantity,
  resolveUnitCategoryRoom
} from '../utils/armyHoldingDistributionUi';

function resolveDraftByGroupId(unitGroups, distributionPlan) {
  const quantityByGroupId = {};
  const planByGroupId = new Map(
    distributionPlan.map((item) => [Number(item.group.id), Number(item.quantity)])
  );

  for (const group of unitGroups) {
    quantityByGroupId[Number(group.id)] = Number(planByGroupId.get(Number(group.id)) ?? 0);
  }

  return quantityByGroupId;
}

// capacityDefault (REQ-SW-480, kupovina): podrazumijevano po slobodnom mjestu u formacijskim tablicama; dok se
// raspodjela rucno ne mijenja, salje se bez rucne raspodjele pa isporuka puni mjesta u trenutku predaje, visak u Rezervu.
function useHoldingDistributionDraft(
  groups,
  holdingGroupId,
  totalQuantity,
  weaponCategory = null,
  initialZeroGroupIds = null,
  { capacityDefault = false } = {}
) {
  const numericHoldingGroupId = Number(holdingGroupId);
  const parsedTotalQuantity = Number(totalQuantity);
  const normalizedTotalQuantity =
    Number.isInteger(parsedTotalQuantity) && parsedTotalQuantity > 0 ? parsedTotalQuantity : 0;
  const [draftByGroupId, setDraftByGroupId] = useState({});
  const [isAutomaticDraft, setIsAutomaticDraft] = useState(true);
  const normalizedInitialZeroGroupIds = useMemo(
    () => new Set(Array.from(initialZeroGroupIds ?? []).map(Number)),
    [initialZeroGroupIds]
  );

  const unitGroups = useMemo(() => {
    if (!Number.isInteger(numericHoldingGroupId) || numericHoldingGroupId <= 0) {
      return [];
    }

    return resolveDescendantUnitGroups(groups, numericHoldingGroupId);
  }, [groups, numericHoldingGroupId]);

  const defaultRecipientUnitGroups = useMemo(
    () => unitGroups.filter((group) => !normalizedInitialZeroGroupIds.has(Number(group.id))),
    [normalizedInitialZeroGroupIds, unitGroups]
  );

  const capacityPlan = useMemo(
    () => (weaponCategory ? createCapacityDistributionPlan(normalizedTotalQuantity, defaultRecipientUnitGroups, weaponCategory) : null),
    [defaultRecipientUnitGroups, normalizedTotalQuantity, weaponCategory]
  );
  const useCapacity = capacityDefault && Boolean(capacityPlan);

  const defaultDistributionPlan = useMemo(
    () => (useCapacity ? capacityPlan.plan : resolveEvenDistributionPlan(normalizedTotalQuantity, defaultRecipientUnitGroups)),
    [capacityPlan, defaultRecipientUnitGroups, normalizedTotalQuantity, useCapacity]
  );

  useEffect(() => {
    setDraftByGroupId(resolveDraftByGroupId(unitGroups, defaultDistributionPlan));
    setIsAutomaticDraft(true);
  }, [unitGroups, defaultDistributionPlan]);

  const isAutomatic = useCapacity && isAutomaticDraft;
  const overflowQuantity = isAutomatic ? capacityPlan.overflow : 0;

  const distributionPlan = useMemo(
    () =>
      unitGroups.map((group) => ({
        group,
        quantity: Number(draftByGroupId[Number(group.id)] ?? 0),
        existingCategoryQuantity: resolveUnitCategoryQuantity(group, weaponCategory),
        room: weaponCategory ? resolveUnitCategoryRoom(group, weaponCategory) : Infinity,
        isInitiallyZero: normalizedInitialZeroGroupIds.has(Number(group.id))
      })),
    [draftByGroupId, normalizedInitialZeroGroupIds, unitGroups, weaponCategory]
  );

  const totalAssignedQuantity = useMemo(
    () => distributionPlan.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0),
    [distributionPlan]
  );

  const hasMatchingTotal = totalAssignedQuantity + overflowQuantity === normalizedTotalQuantity;
  const hasPositiveDistribution = distributionPlan.some((item) => Number(item.quantity) > 0);
  const isValid = unitGroups.length > 0 && (isAutomatic || (hasMatchingTotal && hasPositiveDistribution));

  const updateUnitQuantity = (groupId, nextQuantityValue) => {
    const parsedQuantity = Number(nextQuantityValue);
    const normalizedQuantity =
      Number.isInteger(parsedQuantity) && parsedQuantity >= 0 ? parsedQuantity : 0;

    setIsAutomaticDraft(false);
    setDraftByGroupId((previous) => ({
      ...previous,
      [Number(groupId)]: normalizedQuantity
    }));
  };

  const resetEvenDistribution = () => {
    setDraftByGroupId(resolveDraftByGroupId(unitGroups, defaultDistributionPlan));
    setIsAutomaticDraft(true);
  };

  const applyDistributionTemplate = (template) => {
    let templatePlan = resolveEvenDistributionPlan(normalizedTotalQuantity, defaultRecipientUnitGroups);

    if (template === 'capacity' && capacityPlan) {
      templatePlan = capacityPlan.plan;
    }

    if (template === 'zero') {
      templatePlan = createZeroDistributionPlan(unitGroups);
    }

    if (template === 'balance_category') {
      templatePlan = createBalancedCategoryPlan(normalizedTotalQuantity, defaultRecipientUnitGroups, weaponCategory);
    }

    if (template === 'low_points') {
      templatePlan = createLowPointsDistributionPlan(normalizedTotalQuantity, defaultRecipientUnitGroups);
    }

    setIsAutomaticDraft(template === 'capacity');
    setDraftByGroupId(resolveDraftByGroupId(unitGroups, templatePlan));
  };

  const payloadDistribution = useMemo(
    () =>
      isAutomatic
        ? null
        : distributionPlan
          .filter((item) => Number(item.quantity) > 0)
          .map((item) => ({
            groupId: Number(item.group.id),
            quantity: Number(item.quantity)
          })),
    [distributionPlan, isAutomatic]
  );

  return {
    applyDistributionTemplate,
    defaultRecipientUnitGroups,
    distributionPlan,
    hasMatchingTotal,
    isAutomatic,
    isValid,
    overflowQuantity,
    payloadDistribution,
    resetEvenDistribution,
    totalAssignedQuantity,
    unitGroups,
    updateUnitQuantity
  };
}

export default useHoldingDistributionDraft;
