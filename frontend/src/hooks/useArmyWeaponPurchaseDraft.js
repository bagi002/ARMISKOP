import { useMemo } from 'react';
import useHoldingDistributionDraft from './useHoldingDistributionDraft';
import { resolveArmyBudgetOwner } from '../utils/armyBudgetOwnerUi';
import { isCategoryEmbargoed } from '../utils/armyUnPurchaseLimitUi';

function useArmyWeaponPurchaseDraft(draft, simulation, army, groups) {
  const selectedMarketWeapon = useMemo(() => {
    const marketWeaponId = Number(draft.marketWeaponId);

    if (!Number.isInteger(marketWeaponId) || marketWeaponId <= 0) {
      return null;
    }

    return simulation?.marketWeapons?.find((weapon) => Number(weapon.id) === marketWeaponId) ?? null;
  }, [draft.marketWeaponId, simulation?.marketWeapons]);

  const budgetOwner = useMemo(() => resolveArmyBudgetOwner(simulation, army), [army, simulation]);
  const selectedState = budgetOwner.state;

  const normalizedQuantity = useMemo(() => {
    const quantity = Number(draft.quantity);
    return Number.isInteger(quantity) && quantity > 0 ? quantity : 0;
  }, [draft.quantity]);
  const availableBudget = budgetOwner.budget;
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
  const isUnEmbargoed = Boolean(
    army?.unPurchasePolicy?.isUnMember
    && selectedMarketWeapon
    && isCategoryEmbargoed(army.unPurchasePolicy, selectedMarketWeapon.category)
  );
  const canSubmit = Boolean(
    selectedMarketWeapon
    && normalizedQuantity > 0
    && draft.groupId
    && hasEnoughBudget
    && hasValidHoldingTarget
    && !isUnEmbargoed
  );

  return {
    availableBudget,
    budgetOwner,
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
