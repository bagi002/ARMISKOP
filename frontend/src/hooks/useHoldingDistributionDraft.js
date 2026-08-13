import { useEffect, useMemo, useState } from 'react';
import { resolveDescendantUnitGroups, resolveEvenDistributionPlan } from '../utils/armyWeaponTreeUi';
import {
  createBalancedCategoryPlan,
  createLowPointsDistributionPlan,
  createZeroDistributionPlan,
  resolveUnitCategoryQuantity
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

function useHoldingDistributionDraft(
  groups,
  holdingGroupId,
  totalQuantity,
  weaponCategory = null,
  initialZeroGroupIds = null
) {
  const numericHoldingGroupId = Number(holdingGroupId);
  const parsedTotalQuantity = Number(totalQuantity);
  const normalizedTotalQuantity =
    Number.isInteger(parsedTotalQuantity) && parsedTotalQuantity > 0 ? parsedTotalQuantity : 0;
  const [draftByGroupId, setDraftByGroupId] = useState({});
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

  const evenDistributionPlan = useMemo(
    () => resolveEvenDistributionPlan(normalizedTotalQuantity, defaultRecipientUnitGroups),
    [defaultRecipientUnitGroups, normalizedTotalQuantity]
  );

  useEffect(() => {
    setDraftByGroupId(resolveDraftByGroupId(unitGroups, evenDistributionPlan));
  }, [unitGroups, evenDistributionPlan]);

  const distributionPlan = useMemo(
    () =>
      unitGroups.map((group) => {
        const isInitiallyZero = normalizedInitialZeroGroupIds.has(Number(group.id));

        return {
          group,
          quantity: Number(draftByGroupId[Number(group.id)] ?? 0),
          existingCategoryQuantity: resolveUnitCategoryQuantity(group, weaponCategory),
          isInitiallyZero
        };
      }),
    [draftByGroupId, normalizedInitialZeroGroupIds, unitGroups, weaponCategory]
  );

  const totalAssignedQuantity = useMemo(
    () => distributionPlan.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0),
    [distributionPlan]
  );

  const hasMatchingTotal = totalAssignedQuantity === normalizedTotalQuantity;
  const hasPositiveDistribution = distributionPlan.some((item) => Number(item.quantity) > 0);
  const isValid = unitGroups.length > 0 && hasMatchingTotal && hasPositiveDistribution;

  const updateUnitQuantity = (groupId, nextQuantityValue) => {
    const parsedQuantity = Number(nextQuantityValue);
    const normalizedQuantity =
      Number.isInteger(parsedQuantity) && parsedQuantity >= 0 ? parsedQuantity : 0;

    setDraftByGroupId((previous) => ({
      ...previous,
      [Number(groupId)]: normalizedQuantity
    }));
  };

  const resetEvenDistribution = () => {
    setDraftByGroupId(resolveDraftByGroupId(unitGroups, evenDistributionPlan));
  };

  const applyDistributionTemplate = (template) => {
    let templatePlan = evenDistributionPlan;

    if (template === 'zero') {
      templatePlan = createZeroDistributionPlan(unitGroups);
    }

    if (template === 'balance_category') {
      templatePlan = createBalancedCategoryPlan(normalizedTotalQuantity, defaultRecipientUnitGroups, weaponCategory);
    }

    if (template === 'low_points') {
      templatePlan = createLowPointsDistributionPlan(normalizedTotalQuantity, defaultRecipientUnitGroups);
    }

    setDraftByGroupId(resolveDraftByGroupId(unitGroups, templatePlan));
  };

  const payloadDistribution = useMemo(
    () =>
      distributionPlan
        .filter((item) => Number(item.quantity) > 0)
        .map((item) => ({
          groupId: Number(item.group.id),
          quantity: Number(item.quantity)
        })),
    [distributionPlan]
  );

  return {
    applyDistributionTemplate,
    defaultRecipientUnitGroups,
    distributionPlan,
    hasMatchingTotal,
    isValid,
    payloadDistribution,
    resetEvenDistribution,
    totalAssignedQuantity,
    unitGroups,
    updateUnitQuantity
  };
}

export default useHoldingDistributionDraft;
