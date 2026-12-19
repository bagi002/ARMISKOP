import ArmyModalFooter from './army/ArmyModalFooter';
import { useId, useEffect, useMemo, useState } from 'react';
import ArmyWeaponSaleFields from './ArmyWeaponSaleFields';
import useArmyTransferTargets from '../hooks/useArmyTransferTargets';
import { resolveArmyBudgetOwner } from '../utils/armyBudgetOwnerUi';
import { disposalModeOptions, resolveSaleQuote, validateSaleDraft } from '../utils/armyWeaponSaleUi';
import GameModal from './ui/GameModal';
import { GameButton } from './ui';


const initialSaleDraft = { mode: 'retire', buyerGroupId: '', factorPercent: 100 };

// Povlacenje iz upotrebe ili prodaja naoruzanja trecoj strani / drugoj drzavi.
function ArmyWeaponRetireModal({ isOpen, stack, simulation, simulationId, sourceArmy, isSaving, errorMessage, onClose, onSubmit }) {
  const formId = useId();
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
  const validationError = validateSaleDraft(saleDraft, stack);
  const selectedMode = disposalModeOptions.find((option) => option.value === mode);

  const handleFieldChange = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSaving || Boolean(validationError)) return;
    onSubmit({ ...saleDraft, quantity: Number(quantity) });
  };

  return (
    <GameModal isOpen eyebrow="Vojska" title="Povuci ili prodaj naoružanje" onClose={onClose} className="army-modal-card"
      footer={<ArmyModalFooter formId={formId} isSaving={isSaving} disabled={Boolean(validationError)}
        label={mode === 'retire' ? 'Povuci iz upotrebe' : 'Prodaj'} summary={mode === 'retire' ? `${quantity} kom. se trajno uklanja bez naknade.` : `${quantity} kom. napušta vojsku; pregled cijene i kupca je iznad.`} onClose={onClose} />}>

        <form id={formId} className="simulation-form" onSubmit={handleSubmit}>
          <p className="ui-muted">
            {stack.name} ({stack.categoryLabel}) - trenutno stanje: <strong>{(stack.quantity ?? 0).toLocaleString('sr-RS')}</strong>
          </p>

          <div className="army-sale-modes" role="radiogroup" aria-label="Način">
            {disposalModeOptions.map((option) => (
              <GameButton key={option.value} role="radio" aria-checked={mode === option.value} disabled={seller.isUn && option.value !== 'retire'} onClick={() => handleFieldChange('mode', option.value)} variant={mode === option.value ? 'primary' : 'ghost'}
              >
                {option.label}
              </GameButton>
            ))}
          </div>
          <p className="ui-muted">{seller.isUn ? 'Naoružanje UN vojski se ne prodaje.' : selectedMode?.hint}</p>

          <div className="form-grid army-modal-grid">
            <label>
              Količina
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

          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}


        </form>
    </GameModal>
  );
}

export default ArmyWeaponRetireModal;
