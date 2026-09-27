import { useEffect, useMemo, useState } from 'react';
import useArmyWeaponPurchaseDraft from '../hooks/useArmyWeaponPurchaseDraft';
import ArmyUnPurchaseLimitNotice from './ArmyUnPurchaseLimitNotice';
import ArmyWeaponMarketPicker from './ArmyWeaponMarketPicker';
import ArmyWeaponPurchaseSummary from './ArmyWeaponPurchaseSummary';
import { marketWeaponCategoryOptions } from '../utils/simulationMarketUi';
import { resolveSortedMarketWeapons } from '../utils/armyWeaponPurchaseCatalogUi';

function ArmyWeaponStackModal({ isOpen, initialDraft, simulation, army, groups, isSaving, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState(initialDraft);
  const [selectedCategory, setSelectedCategory] = useState(marketWeaponCategoryOptions[0]?.value ?? '');
  const [sortKey, setSortKey] = useState('price_asc');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const marketWeapons = simulation?.marketWeapons ?? [];
    const initialMarketWeaponId = Number(initialDraft.marketWeaponId);
    const preferredInitialWeapon =
      marketWeapons.find((weapon) => Number(weapon.id) === initialMarketWeaponId) ?? marketWeapons[0] ?? null;
    const defaultCategory = preferredInitialWeapon?.category ?? marketWeaponCategoryOptions[0]?.value ?? '';
    const defaultCategoryWeapons = marketWeapons.filter((weapon) => String(weapon.category) === String(defaultCategory));
    const defaultSelectedWeapon = resolveSortedMarketWeapons(defaultCategoryWeapons, 'price_asc')[0] ?? null;

    setSelectedCategory(defaultCategory);
    setSortKey('price_asc');
    setDraft({
      ...initialDraft,
      marketWeaponId: defaultSelectedWeapon ? String(defaultSelectedWeapon.id) : ''
    });
  }, [
    initialDraft.groupId,
    initialDraft.marketWeaponId,
    initialDraft.modernizationLevel,
    initialDraft.quantity,
    isOpen,
    simulation?.marketWeapons
  ]);

  const filteredAndSortedMarketWeapons = useMemo(() => {
    const marketWeapons = simulation?.marketWeapons ?? [];

    const filteredWeapons = selectedCategory
      ? marketWeapons.filter((weapon) => String(weapon.category) === String(selectedCategory))
      : marketWeapons;

    return resolveSortedMarketWeapons(filteredWeapons, sortKey);
  }, [selectedCategory, simulation?.marketWeapons, sortKey]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setDraft((previous) => {
      const currentWeaponId = Number(previous.marketWeaponId);
      const hasCurrentWeapon = filteredAndSortedMarketWeapons.some((weapon) => Number(weapon.id) === currentWeaponId);

      if (hasCurrentWeapon) {
        return previous;
      }

      const firstAvailableWeapon = filteredAndSortedMarketWeapons[0] ?? null;
      const nextMarketWeaponId = firstAvailableWeapon ? String(firstAvailableWeapon.id) : '';

      if (previous.marketWeaponId === nextMarketWeaponId) {
        return previous;
      }

      return {
        ...previous,
        marketWeaponId: nextMarketWeaponId
      };
    });
  }, [filteredAndSortedMarketWeapons, isOpen]);

  const purchase = useArmyWeaponPurchaseDraft(draft, simulation, army, groups);
  const {
    availableBudget, budgetOwner, canSubmit, hasEnoughBudget, holdingDistributionDraft, normalizedQuantity,
    remainingBudget, selectedGroup, selectedMarketWeapon, totalPurchaseCost
  } = purchase;
  const selectedMarketWeaponId = Number(draft.marketWeaponId);
  const selectedCategoryLabel =
    marketWeaponCategoryOptions.find((option) => option.value === selectedCategory)?.label ?? selectedCategory;

  if (!isOpen) {
    return null;
  }

  const handleFieldChange = (key, value) => {
    setDraft((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    onSubmit({
      ...draft,
      holdingDistribution:
        selectedGroup?.type === 'holding' ? holdingDistributionDraft.payloadDistribution : undefined
    });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Kupi naoruzanje"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Kupi naoruzanje za vojsku</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <ArmyWeaponMarketPicker
            draft={draft}
            groups={groups}
            unPurchasePolicy={army?.unPurchasePolicy}
            selectedCategory={selectedCategory}
            sortKey={sortKey}
            weapons={filteredAndSortedMarketWeapons}
            selectedWeaponId={selectedMarketWeaponId}
            onCategoryChange={setSelectedCategory}
            onSortChange={setSortKey}
            onFieldChange={handleFieldChange}
          />

          <ArmyUnPurchaseLimitNotice
            policy={army?.unPurchasePolicy}
            category={selectedCategory}
            categoryLabel={selectedCategoryLabel}
            quantity={normalizedQuantity}
            stateName={army?.stateName ?? ''}
          />

          <ArmyWeaponPurchaseSummary
            selectedMarketWeapon={selectedMarketWeapon}
            selectedStateName={budgetOwner.name}
            availableBudget={availableBudget}
            totalPurchaseCost={totalPurchaseCost}
            remainingBudget={remainingBudget}
            hasEnoughBudget={hasEnoughBudget}
            selectedGroup={selectedGroup}
            holdingDistributionDraft={holdingDistributionDraft}
            normalizedQuantity={normalizedQuantity}
            errorMessage={errorMessage}
            isSaving={isSaving}
            canSubmit={canSubmit}
          />
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponStackModal;
