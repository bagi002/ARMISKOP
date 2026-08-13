import { useMemo } from 'react';
import useHoldingDistributionDraft from './useHoldingDistributionDraft';

function useArmyWeaponPurchaseDraft(draft, simulation, army, groups) {
  const selectedMarketWeapon = useMemo(() => {
    const marketWeaponId = Number(draft.marketWeaponId);

    if (!Number.isInteger(marketWeaponId) || marketWeaponId <= 0) {
      return null;
    }

    return simulation?.marketWeapons?.find((weapon) => Number(weapon.id) === marketWeaponId) ?? null;
  }, [draft.marketWeaponId, simulation?.marketWeapons]);

  const selectedState = useMemo(() => {
    const armyStateId = Number(army?.stateId);

    if (!Number.isInteger(armyStateId) || armyStateId <= 0) {
      return null;
    }

    return simulation?.states?.find((state) => Number(state.id) === armyStateId) ?? null;
  }, [army?.stateId, simulation?.states]);

  const normalizedQuantity = useMemo(() => {
    const quantity = Number(draft.quantity);
    return Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
  }, [draft.quantity]);
  const budgetValue = Number(selectedState?.startingBudgetEur ?? selectedState?.startingBudget ?? 0);
  const availableBudget = Number.isFinite(budgetValue) ? budgetValue : 0;
  const totalPurchaseCost = selectedMarketWeapon
    ? Number(selectedMarketWeapon.price ?? 0) * normalizedQuantity
    : 0;
  const remainingBudget = availableBudget - totalPurchaseCost;
  const hasEnoughBudget = remainingBudget >= 0;
  const selectedGroup = useMemo(() => {
    const groupId = Number(draft.groupId);
    return Number.isInteger(groupId) && groupId > 0
      ? groups.find((group) => Number(group.id) === groupId) ?? null
      : null;
  }, [draft.groupId, groups]);
  const holdingDistributionDraft = useHoldingDistributionDraft(
    groups,
    selectedGroup?.type === 'holding' ? selectedGroup.id : null,
    normalizedQuantity,
    selectedMarketWeapon?.category
  );
  const hasValidHoldingTarget = selectedGroup?.type !== 'holding' || holdingDistributionDraft.isValid;
  const canSubmit = Boolean(
    selectedMarketWeapon
    && normalizedQuantity > 0
    && draft.groupId
    && hasEnoughBudget
    && hasValidHoldingTarget
  );

  return {
    availableBudget,
    canSubmit,
    hasEnoughBudget,
    holdingDistributionDraft,
    normalizedQuantity,
    remainingBudget,
    selectedGroup,
    selectedMarketWeapon,
    selectedState,
    totalPurchaseCost
  };
}

export default useArmyWeaponPurchaseDraft;
