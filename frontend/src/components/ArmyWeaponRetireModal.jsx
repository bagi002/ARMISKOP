import { useEffect, useMemo, useState } from 'react';
import ArmyWeaponSaleFields from './ArmyWeaponSaleFields';
import useArmyTransferTargets from '../hooks/useArmyTransferTargets';
import { resolveArmyBudgetOwner } from '../utils/armyBudgetOwnerUi';
import { disposalModeOptions, resolveSaleQuote, validateSaleDraft } from '../utils/armyWeaponSaleUi';

const initialSaleDraft = { mode: 'retire', buyerGroupId: '', factorPercent: 100 };

// Povlacenje iz upotrebe ili prodaja naoruzanja trecoj strani / drugoj drzavi.
function ArmyWeaponRetireModal({ isOpen, stack, simulation, simulationId, sourceArmy, isSaving, errorMessage, onClose, onSubmit }) {
  const [quantity, setQuantity] = useState(1);
  const [draft, setDraft] = useState(initialSaleDraft);
  const targets = useArmyTransferTargets(simulationId, simulation, sourceArmy?.id, isOpen && draft.mode === 'state');
  const seller = resolveArmyBudgetOwner(simulation, sourceArmy);
  const unArmyStateId = Number(simulation?.unOrganization?.armyStateId);
  const buyerTargets = useMemo(
    () => ({
      ...targets,
      targetArmyOptions: targets.targetArmyOptions.filter(
        (army) => Number(army.stateId) !== Number(sourceArmy?.stateId) && Number(army.stateId) !== unArmyStateId
      )
    }),
    [sourceArmy?.stateId, targets, unArmyStateId]
  );

  useEffect(() => {
    if (!isOpen || !stack) return;
    setQuantity(stack.quantity ?? 1);
    setDraft(initialSaleDraft);
  }, [isOpen, stack]);

  useEffect(() => {
    setDraft((previous) => ({ ...previous, buyerGroupId: '' }));
  }, [targets.targetArmyId]);

  if (!isOpen || !stack) return null;

  const mode = seller.isUn ? 'retire' : draft.mode;
  const saleDraft = { ...draft, mode, quantity, buyerArmyId: targets.targetArmyId };
  const quote = resolveSaleQuote(stack, quantity, mode, draft.factorPercent);
  const buyerBudget = resolveArmyBudgetOwner(simulation, targets.targetArmy).budget;
  const validationError = mode === 'retire' ? '' : validateSaleDraft(saleDraft, stack);
  const selectedMode = disposalModeOptions.find((option) => option.value === mode);

  const handleFieldChange = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({ ...saleDraft, quantity: Number(quantity) });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Povlacenje ili prodaja naoruzanja"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Povuci ili prodaj naoruzanje</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <p className="muted-text">
            {stack.name} ({stack.categoryLabel}) - trenutno stanje: <strong>{(stack.quantity ?? 0).toLocaleString('sr-RS')}</strong>
          </p>

          <div className="army-sale-modes" role="radiogroup" aria-label="Nacin">
            {disposalModeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={mode === option.value}
                className={`button ${mode === option.value ? 'primary' : 'ghost'}`}
                disabled={seller.isUn && option.value !== 'retire'}
                onClick={() => handleFieldChange('mode', option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="muted-text">{seller.isUn ? 'Naoruzanje UN vojski se ne prodaje.' : selectedMode?.hint}</p>

          <div className="form-grid army-modal-grid">
            <label>
              Kolicina
              <input type="number" min={1} max={stack.quantity} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            </label>
          </div>

          {mode !== 'retire' ? (
            <ArmyWeaponSaleFields
              mode={mode}
              draft={saleDraft}
              targets={buyerTargets}
              quote={quote}
              sellerBudget={seller.budget}
              buyerBudget={buyerBudget}
              onFieldChange={handleFieldChange}
            />
          ) : null}

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button secondary" disabled={isSaving || Boolean(validationError)} title={validationError}>
              {isSaving ? 'Cuvanje...' : mode === 'retire' ? 'Povuci iz upotrebe' : 'Prodaj'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponRetireModal;
