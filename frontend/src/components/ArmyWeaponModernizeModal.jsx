import { useEffect, useMemo, useState } from 'react';
import ArmyWeaponModernizeNameField from './ArmyWeaponModernizeNameField';
import { resolveStackSplitPlan } from '../utils/holdingAggregatedStackActions';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveDefaultModernizedName, resolveModernizationSuggestions } from '../utils/weaponModernizationPresetUi';

const MAX_MODERNIZATION_LEVEL = 3;
const MODERNIZATION_PRICE_FACTOR = 0.3;

function ArmyWeaponModernizeModal({
  isOpen,
  stack,
  simulation,
  army,
  modernizationPresets,
  isSaving,
  errorMessage,
  onClose,
  onSubmit
}) {
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');

  const modernizationSuggestions = useMemo(
    () => resolveModernizationSuggestions(modernizationPresets, stack),
    [modernizationPresets, stack]
  );

  useEffect(() => {
    if (!isOpen || !stack) {
      return;
    }

    setQuantity(stack.quantity ?? 1);
    setName(resolveDefaultModernizedName(modernizationSuggestions, stack));
  }, [isOpen, modernizationSuggestions, stack]);

  const selectedState = useMemo(() => {
    const armyStateId = Number(army?.stateId);

    if (!Number.isInteger(armyStateId) || armyStateId <= 0) {
      return null;
    }

    return simulation?.states?.find((state) => Number(state.id) === armyStateId) ?? null;
  }, [army?.stateId, simulation?.states]);

  const availableBudget = useMemo(() => {
    if (!selectedState) {
      return 0;
    }

    const value = Number(selectedState.startingBudgetEur ?? selectedState.startingBudget ?? 0);
    return Number.isFinite(value) ? value : 0;
  }, [selectedState]);

  const normalizedQuantity = useMemo(() => {
    const parsed = Number(quantity);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
  }, [quantity]);

  if (!isOpen || !stack) {
    return null;
  }

  const resolveModernizationCost = () => {
    if (!stack.isHoldingAggregated) {
      return Number(stack.price ?? 0) * MODERNIZATION_PRICE_FACTOR * normalizedQuantity;
    }

    try {
      const splitPlan = resolveStackSplitPlan(stack.sourceStacks, normalizedQuantity);
      return splitPlan.reduce((sum, item) => sum + Number(item.unitPrice ?? 0) * MODERNIZATION_PRICE_FACTOR * Number(item.quantity ?? 0), 0);
    } catch (_error) {
      return 0;
    }
  };

  const modernizationLevel = Number(stack.modernizationLevel ?? 0);
  const isMaxModernized = modernizationLevel >= MAX_MODERNIZATION_LEVEL;
  const modernizationCost = resolveModernizationCost();
  const remainingBudget = availableBudget - modernizationCost;
  const hasEnoughBudget = remainingBudget >= 0;
  const normalizedName = name.trim();
  const canSubmit =
    !isMaxModernized &&
    normalizedQuantity > 0 &&
    normalizedQuantity <= Number(stack.quantity ?? 0) &&
    hasEnoughBudget &&
    Boolean(normalizedName);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({ quantity: normalizedQuantity, name: normalizedName });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Modernizacija naoruzanja"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Modernizuj naoruzanje</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <p className="muted-text">
            {stack.name} ({stack.categoryLabel}) - dostupno: <strong>{(stack.quantity ?? 0).toLocaleString('sr-RS')}</strong>
          </p>
          <p className="muted-text">
            Nivo modernizacije: <strong>{modernizationLevel}/3</strong>
            {isMaxModernized ? ' (maksimum dostignut)' : ` -> nakon akcije: ${modernizationLevel + 1}/3`}
          </p>

          <div className="form-grid army-modal-grid">
            <ArmyWeaponModernizeNameField
              suggestions={modernizationSuggestions}
              value={name}
              isDisabled={isMaxModernized}
              onChange={setName}
            />

            <label>
              Kolicina za modernizaciju
              <input
                type="number"
                min={1}
                max={stack.quantity}
                step={1}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                disabled={isMaxModernized}
              />
            </label>
          </div>

          <div className="army-weapon-preview muted-text">
            {!stack.isHoldingAggregated ? (
              <p>
                Cena modernizacije po jedinici:{' '}
                <strong>{formatRoundedNumber(Number(stack.price ?? 0) * MODERNIZATION_PRICE_FACTOR)}</strong>
              </p>
            ) : (
              <p>Cena modernizacije po jedinici zavisi od izvornih stackova iz objedinjenog reda.</p>
            )}
            <p>
              Ukupna cena: <strong>{formatRoundedNumber(modernizationCost)}</strong>
            </p>
            <p>
              Budzet drzave ({selectedState?.name ?? army?.stateName ?? 'Drzava vojske'}):{' '}
              <strong>{formatRoundedNumber(availableBudget)}</strong>
            </p>
            <p className={hasEnoughBudget ? 'form-message success' : 'form-message error'}>
              Preostali budzet nakon modernizacije: {formatRoundedNumber(remainingBudget)}
            </p>
            {!isMaxModernized ? (
              <p>
                Efekat modernizacije: <strong>+20%</strong> na ATK / DEF / HELTH.
              </p>
            ) : null}
          </div>

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving || !canSubmit}>
              {isSaving ? 'Cuvanje...' : 'Potvrdi modernizaciju'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponModernizeModal;
