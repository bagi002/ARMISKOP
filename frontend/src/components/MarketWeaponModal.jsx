import { useMarketPricePreview } from '../hooks/useMarketPricePreview';
import { useEffect, useMemo, useState } from 'react';
import MarketRangeField from './MarketRangeField';
import MarketWeaponPriceHint from './MarketWeaponPriceHint';
import { marketWeaponCategoryByValue, marketWeaponCategoryOptions, resolveWeaponPoints } from '../utils/simulationMarketUi';
import { resolveAverageValue, resolveNormalizedRangeValue } from '../utils/marketWeaponModalUi';
function MarketWeaponModal({ simulationId, isOpen, initialDraft, isSaving, errorMessage, onClose, onSubmit }) {
  const [name, setName] = useState(initialDraft.name ?? '');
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
  }, [initialDraft.attack, initialDraft.category, initialDraft.defense, initialDraft.health, initialDraft.name, isOpen]);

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
  }, [isOpen, selectedCategory]);

  const currentPoints = useMemo(() => resolveWeaponPoints({ attack, defense, health }), [attack, defense, health]);
  const quote = useMarketPricePreview(simulationId, isOpen, category, attack, defense, health);

  const handleFillRecommendedValues = () => {
    if (!selectedCategory) {
      return;
    }
    setAttack(resolveAverageValue(selectedCategory.limits.attack.min, selectedCategory.limits.attack.max));
    setDefense(resolveAverageValue(selectedCategory.limits.defense.min, selectedCategory.limits.defense.max));
    setHealth(resolveAverageValue(selectedCategory.limits.health.min, selectedCategory.limits.health.max));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (quote.price === null || quote.error) return;
    onSubmit({
      name: name.trim(),
      category,
      attack: Number(attack),
      defense: Number(defense),
      health: Number(health)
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
            </div>
            <MarketWeaponPriceHint points={currentPoints} price={quote.price} error={quote.error} />
          </section>
          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}
          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving || quote.price === null || Boolean(quote.error)}>
              {isSaving ? 'Cuvanje...' : 'Kreiraj naoruzanje'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default MarketWeaponModal;
