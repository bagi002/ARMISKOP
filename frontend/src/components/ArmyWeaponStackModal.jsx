import { useEffect, useMemo, useState } from 'react';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import ArmyPurchaseDetailsPreview from './ArmyPurchaseDetailsPreview';

function ArmyWeaponStackModal({ isOpen, initialDraft, simulation, army, groups, isSaving, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState(initialDraft);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setDraft(initialDraft);
  }, [initialDraft.groupId, initialDraft.marketWeaponId, initialDraft.modernizationLevel, initialDraft.quantity, isOpen]);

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

  const availableBudget = useMemo(() => {
    if (!selectedState) {
      return 0;
    }

    const value = Number(selectedState.startingBudgetEur ?? selectedState.startingBudget ?? 0);
    return Number.isFinite(value) ? value : 0;
  }, [selectedState]);

  const totalPurchaseCost = useMemo(() => {
    if (!selectedMarketWeapon) {
      return 0;
    }

    return Number(selectedMarketWeapon.price ?? 0) * normalizedQuantity;
  }, [normalizedQuantity, selectedMarketWeapon]);

  const remainingBudget = availableBudget - totalPurchaseCost;
  const hasEnoughBudget = remainingBudget >= 0;

  const selectedGroup = useMemo(() => {
    const groupId = Number(draft.groupId);

    if (!Number.isInteger(groupId) || groupId <= 0) {
      return null;
    }

    return groups.find((group) => Number(group.id) === groupId) ?? null;
  }, [draft.groupId, groups]);

  const holdingDistributionDraft = useHoldingDistributionDraft(
    groups,
    selectedGroup?.type === 'holding' ? selectedGroup.id : null,
    normalizedQuantity
  );
  const hasValidHoldingTarget = selectedGroup?.type === 'holding' ? holdingDistributionDraft.isValid : true;
  const canSubmit =
    Boolean(selectedMarketWeapon) &&
    normalizedQuantity > 0 &&
    Boolean(draft.groupId) &&
    hasEnoughBudget &&
    hasValidHoldingTarget;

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
          <div className="form-grid army-modal-grid">
            <label>
              Naoruzanje sa marketa
              <select value={draft.marketWeaponId} onChange={(event) => handleFieldChange('marketWeaponId', event.target.value)}>
                <option value="">Izaberi naoruzanje</option>
                {(simulation?.marketWeapons ?? []).map((weapon) => (
                  <option key={weapon.id} value={weapon.id}>
                    {weapon.name} ({weapon.categoryLabel})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Grupa/Jedinica
              <select value={draft.groupId ?? ''} onChange={(event) => handleFieldChange('groupId', event.target.value)}>
                <option value="">Izaberi grupu</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name} {group.type === 'holding' ? '(holding)' : '(jedinica)'}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Kolicina
              <input
                type="number"
                min={1}
                step={1}
                value={draft.quantity}
                onChange={(event) => handleFieldChange('quantity', event.target.value)}
              />
            </label>
          </div>

          <div className="army-weapon-preview muted-text">
            <ArmyPurchaseDetailsPreview
              selectedMarketWeapon={selectedMarketWeapon}
              selectedStateName={selectedState?.name ?? army?.stateName ?? 'Drzava vojske'}
              availableBudget={availableBudget}
              totalPurchaseCost={totalPurchaseCost}
              remainingBudget={remainingBudget}
              hasEnoughBudget={hasEnoughBudget}
              selectedGroup={selectedGroup}
              holdingDistribution={{
                unitGroups: holdingDistributionDraft.unitGroups,
                plan: holdingDistributionDraft.distributionPlan,
                onQuantityChange: holdingDistributionDraft.updateUnitQuantity,
                onResetEvenDistribution: holdingDistributionDraft.resetEvenDistribution,
                totalAssignedQuantity: holdingDistributionDraft.totalAssignedQuantity,
                totalQuantity: normalizedQuantity
              }}
            />
          </div>

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving || !canSubmit}>
              {isSaving ? 'Cuvanje...' : 'Kupi naoruzanje'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponStackModal;
