import { useMemo } from 'react';
import { resolveArmyBudgetOwner } from '../utils/armyBudgetOwnerUi';
import { isCategoryEmbargoed } from '../utils/armyUnPurchaseLimitUi';

// Nacrt zahteva za ugovor iz vojske: izabrana ponuda i okvirna vrednost (konacna cena je u ponudi kompanije).
// Jedinica i raspodela biraju se tek posle potpisa ugovora (REQ-SW-205).
function useArmyWeaponPurchaseDraft(draft, offers, simulation, army) {
  const selectedMarketWeapon = useMemo(() => {
    const productId = Number(draft.productId);

    if (!Number.isInteger(productId) || productId <= 0) {
      return null;
    }

    return offers.find((offer) => Number(offer.id) === productId) ?? null;
  }, [draft.productId, offers]);

  const budgetOwner = useMemo(() => resolveArmyBudgetOwner(simulation, army), [army, simulation]);
  const selectedState = budgetOwner.state;

  const normalizedQuantity = useMemo(() => {
    const quantity = Number(draft.quantity);
    return Number.isInteger(quantity) && quantity > 0 && quantity <= 5000 ? quantity : 0;
  }, [draft.quantity]);
  const availableBudget = budgetOwner.budget;
  const indicativePrice = selectedMarketWeapon && selectedMarketWeapon.freeStock >= normalizedQuantity
    ? selectedMarketWeapon.stockPrice
    : selectedMarketWeapon?.price;
  const totalPurchaseCost = selectedMarketWeapon ? Number(indicativePrice ?? 0) * normalizedQuantity : 0;
  const remainingBudget = availableBudget - totalPurchaseCost;
  const hasEnoughBudget = remainingBudget >= 0;
  const isUnEmbargoed = Boolean(
    army?.unPurchasePolicy?.isUnMember
    && selectedMarketWeapon
    && isCategoryEmbargoed(army.unPurchasePolicy, selectedMarketWeapon.category)
  );
  const canSubmit = Boolean(
    selectedMarketWeapon
    && normalizedQuantity > 0
    && !selectedMarketWeapon.unavailableReason
    && !isUnEmbargoed
  );

  const submitHint = !selectedMarketWeapon ? 'Izaberi model iz liste.'
    : selectedMarketWeapon.unavailableReason || (isUnEmbargoed ? 'UN embargo onemogucava nabavku ovog modela.'
      : !normalizedQuantity ? 'Unesi cijeli broj od 1 do 5000 komada.' : '');

  return {
    submitHint,
    availableBudget,
    budgetOwner,
    canSubmit,
    hasEnoughBudget,
    normalizedQuantity,
    remainingBudget,
    selectedMarketWeapon,
    selectedState,
    totalPurchaseCost
  };
}

export default useArmyWeaponPurchaseDraft;
