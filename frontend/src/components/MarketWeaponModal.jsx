import { useMarketPricePreview } from '../hooks/useMarketPricePreview';
import { useEffect, useMemo, useState } from 'react';
import MarketRangeField from './MarketRangeField';
import MarketWeaponPriceHint from './MarketWeaponPriceHint';
import { marketWeaponCategoryByValue, marketWeaponCategoryOptions, resolveWeaponPoints } from '../utils/simulationMarketUi';
import { resolveAverageValue, resolveNormalizedRangeValue } from '../utils/marketWeaponModalUi';
// Forma naoruzanja sa cenom iz statistika; koristi je GM za rucno dodavanje proizvoda kompaniji (REQ-SW-173).
function MarketWeaponModal({
  simulationId, isOpen, initialDraft, isSaving, errorMessage, onClose, onSubmit,
  title = 'Kreiraj novo naoruzanje', submitLabel = 'Kreiraj naoruzanje', showQuantity = false, categoryOptions = null
}) {
  const [name, setName] = useState(initialDraft.name ?? '');
  const [quantity, setQuantity] = useState(initialDraft.quantity ?? 0);
  const [category, setCategory] = useState(initialDraft.category ?? 'armored_vehicles');
  const [attack, setAttack] = useState(initialDraft.attack ?? '');
  const [defense, setDefense] = useState(initialDraft.defense ?? '');
  const [health, setHealth] = useState(initialDraft.health ?? '');

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setName(initialDraft.name ?? '');
    setCategory(initialDraft.category ?? 'armored_vehicles');
    setAttack(initialDraft.attack ?? '');
    setDefense(initialDraft.defense ?? '');
    setHealth(initialDraft.health ?? '');
    setQuantity(initialDraft.quantity ?? 0);
  }, [initialDraft.attack, initialDraft.category, initialDraft.defense, initialDraft.health, initialDraft.name, isOpen]);

  const selectedCategory = useMemo(() => {
    return marketWeaponCategoryByValue[category] ?? marketWeaponCategoryByValue[marketWeaponCategoryOptions[0].value];
  }, [category]);
  const statStep = selectedCategory?.step ?? 1;

  useEffect(() => {
    if (!isOpen || !selectedCategory) {
      return;
    }
    setAttack((previous) => resolveNormalizedRangeValue(previous, selectedCategory.limits.attack, statStep));
    setDefense((previous) => resolveNormalizedRangeValue(previous, selectedCategory.limits.defense, statStep));
    setHealth((previous) => resolveNormalizedRangeValue(previous, selectedCategory.limits.health, statStep));
  }, [isOpen, selectedCategory, statStep]);

  const currentPoints = useMemo(() => resolveWeaponPoints({ attack, defense, health }), [attack, defense, health]);
  const quote = useMarketPricePreview(simulationId, isOpen, category, attack, defense, health);

  const handleFillRecommendedValues = () => {
    if (!selectedCategory) {
      return;
    }
    setAttack(resolveAverageValue(selectedCategory.limits.attack.min, selectedCategory.limits.attack.max, statStep));
    setDefense(resolveAverageValue(selectedCategory.limits.defense.min, selectedCategory.limits.defense.max, statStep));
    setHealth(resolveAverageValue(selectedCategory.limits.health.min, selectedCategory.limits.health.max, statStep));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (quote.price === null || quote.error) return;
    onSubmit({
      name: name.trim(),
      category,
      attack: Number(attack),
      defense: Number(defense),
      health: Number(health),
      ...(showQuantity ? { quantity: Number(quantity) } : {})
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
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{title}</h2>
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
                  {(categoryOptions ?? Object.values(marketWeaponCategoryByValue)).map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              {showQuantity ? (
                <label>
                  Pocetna zaliha (kom)
                  <input type="number" min={0} step={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                </label>
              ) : null}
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
                step={statStep}
              />
              <MarketRangeField
                label="DEF"
                value={defense}
                onChange={setDefense}
                min={selectedCategory.limits.defense.min}
                max={selectedCategory.limits.defense.max}
                step={statStep}
              />
              <MarketRangeField
                label="HELTH"
                value={health}
                onChange={setHealth}
                min={selectedCategory.limits.health.min}
                max={selectedCategory.limits.health.max}
                step={statStep}
              />
            </div>
            <MarketWeaponPriceHint points={currentPoints} price={quote.price} error={quote.error} />
          </section>
          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}
          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving || quote.price === null || Boolean(quote.error)}>
              {isSaving ? 'Cuvanje...' : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default MarketWeaponModal;
