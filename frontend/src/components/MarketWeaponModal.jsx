import { useEffect, useMemo, useState } from 'react';
import MarketRangeField from './MarketRangeField';
import { marketWeaponCategoryByValue, marketWeaponCategoryOptions, resolvePricePerPoint, resolveWeaponPoints } from '../utils/simulationMarketUi';
import { resolveAutoMarketWeaponPrice, resolveAverageValue, resolveNormalizedRangeValue } from '../utils/marketWeaponModalUi';
import { formatRoundedCurrency } from '../utils/displayNumber';

function MarketWeaponModal({ isOpen, initialDraft, isSaving, errorMessage, onClose, onSubmit }) {
  const [name, setName] = useState(initialDraft.name ?? '');
  const [category, setCategory] = useState(initialDraft.category ?? 'armored_vehicles');
  const [attack, setAttack] = useState(initialDraft.attack ?? '');
  const [defense, setDefense] = useState(initialDraft.defense ?? '');
  const [health, setHealth] = useState(initialDraft.health ?? '');
  const [price, setPrice] = useState(initialDraft.price ?? '');
  const [manualPriceOffset, setManualPriceOffset] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setName(initialDraft.name ?? '');
    setCategory(initialDraft.category ?? 'armored_vehicles');
    setAttack(initialDraft.attack ?? '');
    setDefense(initialDraft.defense ?? '');
    setHealth(initialDraft.health ?? '');
    setPrice(initialDraft.price ?? '');
    setManualPriceOffset(0);
  }, [initialDraft.attack, initialDraft.category, initialDraft.defense, initialDraft.health, initialDraft.name, initialDraft.price, isOpen]);

  const selectedCategory = useMemo(() => {
    return marketWeaponCategoryByValue[category] ?? marketWeaponCategoryByValue[marketWeaponCategoryOptions[0].value];
  }, [category]);

  useEffect(() => {
    if (!isOpen || !selectedCategory) {
      return;
    }
    setAttack((previous) => resolveNormalizedRangeValue(previous, selectedCategory.limits.attack));
    setDefense((previous) => resolveNormalizedRangeValue(previous, selectedCategory.limits.defense));
    setHealth((previous) => resolveNormalizedRangeValue(previous, selectedCategory.limits.health));
    setManualPriceOffset(0);
  }, [isOpen, selectedCategory]);

  const autoPriceBase = useMemo(() => resolveAutoMarketWeaponPrice({ attack, defense, health }, selectedCategory), [
    attack,
    defense,
    health,
    selectedCategory
  ]);

  const currentPoints = useMemo(() => resolveWeaponPoints({ attack, defense, health }), [attack, defense, health]);
  const currentPricePerPoint = useMemo(() => resolvePricePerPoint(price, currentPoints), [price, currentPoints]);

  useEffect(() => {
    if (!isOpen || !selectedCategory) {
      return;
    }
    const resolvedPrice = resolveNormalizedRangeValue(autoPriceBase + manualPriceOffset, selectedCategory.limits.price);
    setPrice((previous) => {
      const normalizedPrevious = resolveNormalizedRangeValue(previous, selectedCategory.limits.price);
      return normalizedPrevious === resolvedPrice ? normalizedPrevious : resolvedPrice;
    });
  }, [autoPriceBase, isOpen, manualPriceOffset, selectedCategory]);

  const handleFillRecommendedValues = () => {
    if (!selectedCategory) {
      return;
    }
    setAttack(resolveAverageValue(selectedCategory.limits.attack.min, selectedCategory.limits.attack.max));
    setDefense(resolveAverageValue(selectedCategory.limits.defense.min, selectedCategory.limits.defense.max));
    setHealth(resolveAverageValue(selectedCategory.limits.health.min, selectedCategory.limits.health.max));
    setManualPriceOffset(0);
  };

  const handlePriceChange = (nextPriceValue) => {
    if (!selectedCategory) {
      return;
    }
    const normalizedPrice = resolveNormalizedRangeValue(nextPriceValue, selectedCategory.limits.price);
    setPrice(normalizedPrice);
    setManualPriceOffset(normalizedPrice - autoPriceBase);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      name: name.trim(),
      category,
      attack: Number(attack),
      defense: Number(defense),
      health: Number(health),
      price: Number(price)
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card market-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Kreiraj naoruzanje"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Kreiraj novo naoruzanje</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>
        <form className="simulation-form market-form" onSubmit={handleSubmit}>
          <section className="market-form-section">
            <h3>Osnovni podaci</h3>
            <div className="form-grid market-form-grid">
              <label>
                Naziv naoruzanja
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="npr. M-84A"
                  required
                />
              </label>
              <label>
                Kategorija
                <select value={category} onChange={(event) => setCategory(event.target.value)}>
                  {Object.values(marketWeaponCategoryByValue).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          <section className="market-form-section">
            <div className="market-section-header">
              <h3>Parametri</h3>
              <button type="button" className="button secondary" onClick={handleFillRecommendedValues} disabled={isSaving}>
                Popuni srednje vrednosti
              </button>
            </div>
            <div className="market-ranges-grid">
              <MarketRangeField
                label="ATK"
                value={attack}
                onChange={setAttack}
                min={selectedCategory.limits.attack.min}
                max={selectedCategory.limits.attack.max}
                step={1}
              />
              <MarketRangeField
                label="DEF"
                value={defense}
                onChange={setDefense}
                min={selectedCategory.limits.defense.min}
                max={selectedCategory.limits.defense.max}
                step={1}
              />
              <MarketRangeField
                label="HELTH"
                value={health}
                onChange={setHealth}
                min={selectedCategory.limits.health.min}
                max={selectedCategory.limits.health.max}
                step={1}
              />
              <MarketRangeField
                label="CENA (EUR)"
                value={price}
                onChange={handlePriceChange}
                min={selectedCategory.limits.price.min}
                max={selectedCategory.limits.price.max}
                step={100}
              />
            </div>
            <p className="muted-text market-price-hint">
              Poeni: <strong>{Number.isFinite(currentPoints) ? currentPoints.toFixed(2) : 'N/A'}</strong>. Cena/poen:{' '}
              <strong>{Number.isFinite(currentPricePerPoint) ? `${currentPricePerPoint.toFixed(2)} EUR` : 'N/A'}</strong> (cilj{' '}
              {selectedCategory.pricePerPoint.target}, opseg {selectedCategory.pricePerPoint.min}-{selectedCategory.pricePerPoint.max}).{' '}
              Auto cena: <strong>{formatRoundedCurrency(autoPriceBase)}</strong>. Rucna korekcija:{' '}
              <strong>
                {manualPriceOffset >= 0 ? '+' : ''}
                {formatRoundedCurrency(manualPriceOffset)}
              </strong>.
            </p>
          </section>
          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}
          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving}>
              {isSaving ? 'Cuvanje...' : 'Kreiraj naoruzanje'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default MarketWeaponModal;
