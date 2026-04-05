import { useEffect, useMemo, useState } from 'react';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import ArmyPurchaseDetailsPreview from './ArmyPurchaseDetailsPreview';
import { marketWeaponCategoryOptions } from '../utils/simulationMarketUi';
import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';

const weaponPurchaseSortOptions = [
  { value: 'price_asc', label: 'Cijena (od nize ka visoj)' },
  { value: 'listed_year_desc', label: 'Godina (novije prvo)' },
  { value: 'attack_desc', label: 'ATK (vece prvo)' },
  { value: 'health_desc', label: 'HELTH (vece prvo)' },
  { value: 'defense_desc', label: 'DEF (vece prvo)' }
];

function resolveWeaponListedYear(weapon) {
  const listedYear = Number(weapon?.listedYear);

  if (Number.isInteger(listedYear) && listedYear > 0) {
    return listedYear;
  }

  const listedAtTimestamp = Date.parse(weapon?.listedAt ?? '');

  if (!Number.isFinite(listedAtTimestamp)) {
    return 0;
  }

  return new Date(listedAtTimestamp).getUTCFullYear();
}

function resolveWeaponListedYearLabel(weapon) {
  const listedYear = resolveWeaponListedYear(weapon);
  return listedYear > 0 ? String(listedYear) : 'N/A';
}

function resolveSortedMarketWeapons(weapons, sortKey) {
  const sortedWeapons = [...weapons];

  switch (sortKey) {
    case 'listed_year_desc':
      return sortedWeapons.sort((left, right) => {
        const yearDelta = resolveWeaponListedYear(right) - resolveWeaponListedYear(left);

        if (yearDelta !== 0) {
          return yearDelta;
        }

        return Number(left.id) - Number(right.id);
      });
    case 'attack_desc':
      return sortedWeapons.sort((left, right) => Number(right.attack ?? 0) - Number(left.attack ?? 0) || Number(left.id) - Number(right.id));
    case 'health_desc':
      return sortedWeapons.sort((left, right) => Number(right.health ?? 0) - Number(left.health ?? 0) || Number(left.id) - Number(right.id));
    case 'defense_desc':
      return sortedWeapons.sort((left, right) => Number(right.defense ?? 0) - Number(left.defense ?? 0) || Number(left.id) - Number(right.id));
    case 'price_asc':
    default:
      return sortedWeapons.sort((left, right) => Number(left.price ?? 0) - Number(right.price ?? 0) || Number(left.id) - Number(right.id));
  }
}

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
  const selectedMarketWeaponId = Number(draft.marketWeaponId);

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
              Kategorija
              <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
                {marketWeaponCategoryOptions.map((categoryOption) => (
                  <option key={categoryOption.value} value={categoryOption.value}>
                    {categoryOption.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Sortiranje
              <select value={sortKey} onChange={(event) => setSortKey(event.target.value)}>
                {weaponPurchaseSortOptions.map((sortOption) => (
                  <option key={sortOption.value} value={sortOption.value}>
                    {sortOption.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Naoruzanje sa marketa
              <select value={draft.marketWeaponId} onChange={(event) => handleFieldChange('marketWeaponId', event.target.value)}>
                <option value="">{filteredAndSortedMarketWeapons.length > 0 ? 'Izaberi naoruzanje' : 'Nema stavki za izbor'}</option>
                {filteredAndSortedMarketWeapons.map((weapon) => (
                  <option key={weapon.id} value={weapon.id}>{weapon.name}</option>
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

          {filteredAndSortedMarketWeapons.length === 0 ? (
            <p className="muted-text">Za izabranu kategoriju trenutno nema dostupnog naoruzanja na marketu.</p>
          ) : (
            <div className="army-weapon-filter-results">
              <p className="muted-text army-weapon-filter-meta">
                Rezultati filtera: <strong>{filteredAndSortedMarketWeapons.length.toLocaleString('sr-RS')}</strong>
              </p>
              <div className="armies-table-wrap">
                <table className="armies-table army-filter-weapons-table">
                  <thead>
                    <tr>
                      <th scope="col">Naziv</th>
                      <th scope="col">CENA</th>
                      <th scope="col">ATK</th>
                      <th scope="col">DEF</th>
                      <th scope="col">HELTH</th>
                      <th scope="col">Godina</th>
                      <th scope="col">Akcija</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAndSortedMarketWeapons.map((weapon) => {
                      const isSelected = Number(weapon.id) === selectedMarketWeaponId;

                      return (
                        <tr key={`filtered-market-weapon-${weapon.id}`} className={isSelected ? 'army-filter-weapon-selected' : ''}>
                          <td>
                            <strong>{weapon.name}</strong>
                          </td>
                          <td>{formatRoundedCurrency(weapon.price)}</td>
                          <td>{formatRoundedNumber(weapon.attack)}</td>
                          <td>{formatRoundedNumber(weapon.defense)}</td>
                          <td>{formatRoundedNumber(weapon.health)}</td>
                          <td>{resolveWeaponListedYearLabel(weapon)}</td>
                          <td>
                            <button
                              type="button"
                              className={isSelected ? 'button secondary' : 'button ghost'}
                              onClick={() => handleFieldChange('marketWeaponId', String(weapon.id))}
                            >
                              {isSelected ? 'Izabrano' : 'Izaberi'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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
