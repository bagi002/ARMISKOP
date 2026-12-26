import ArmyModalFooter from './army/ArmyModalFooter';
import { useId, useEffect, useMemo, useState } from 'react';
import ArmyWeaponModernizeNameField from './ArmyWeaponModernizeNameField';
import { resolveModernizationCost, resolveModernizationGain } from '../utils/weaponModernizationCostUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { listModernizedNames } from '../../../shared/weapons/modernizationNames.js';
import { listModernizationNameOptions, resolveDefaultModernizedName, resolveModernizationSuggestions } from '../utils/weaponModernizationPresetUi';
import { resolveArmyBudgetOwner } from '../utils/armyBudgetOwnerUi';
import GameModal from './ui/GameModal';


const MAX_MODERNIZATION_LEVEL = 3;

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
  const formId = useId();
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

  const budgetOwner = useMemo(() => resolveArmyBudgetOwner(simulation, army), [army, simulation]);
  const availableBudget = budgetOwner.budget;

  const normalizedQuantity = useMemo(() => {
    const parsed = Number(quantity);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
  }, [quantity]);

  if (!isOpen || !stack) {
    return null;
  }

  let modernizationCost = Number.NaN;
  let priceError = '';
  try {
    modernizationCost = resolveModernizationCost(stack, normalizedQuantity);
  } catch (error) {
    priceError = error.message;
  }

  const modernizationLevel = Number(stack.modernizationLevel ?? 0);
  const isMaxModernized = modernizationLevel >= MAX_MODERNIZATION_LEVEL;
  const remainingBudget = availableBudget - modernizationCost;
  const hasEnoughBudget = remainingBudget >= 0;
  const namePlan = listModernizedNames(stack.name, modernizationLevel);
  // Prazno polje znači predefinisani naziv.
  const normalizedName = name.trim() || (namePlan[0]?.name ?? '');
  const gain = resolveModernizationGain(stack);
  const canSubmit =
    !isMaxModernized &&
    gain?.hasGain !== false &&
    normalizedQuantity > 0 &&
    normalizedQuantity <= Number(stack.quantity ?? 0) &&
    hasEnoughBudget &&
    Boolean(normalizedName);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSaving || !canSubmit) return;
    onSubmit({ quantity: normalizedQuantity, name: normalizedName });
  };

  return (
    <GameModal isOpen eyebrow="Vojska" title="Modernizuj naoružanje" onClose={onClose} className="army-modal-card"
      footer={<ArmyModalFooter formId={formId} isSaving={isSaving} disabled={!canSubmit}
        label={'Potvrdi modernizaciju'} summary={`${normalizedQuantity} kom. · MOD ${modernizationLevel}/3 → ${Math.min(3, modernizationLevel + 1)}/3 · cijena ${formatRoundedNumber(modernizationCost)} EUR`} onClose={onClose} />}>

        <form id={formId} className="simulation-form" onSubmit={handleSubmit}>
          <p className="ui-muted">
            {stack.name} ({stack.categoryLabel}) - dostupno: <strong>{(stack.quantity ?? 0).toLocaleString('sr-RS')}</strong>
          </p>
          <p className="ui-muted">
            Nivo modernizacije: <strong>{modernizationLevel}/3</strong>
            {isMaxModernized ? ' (maksimum dostignut)' : ` -> nakon akcije: ${modernizationLevel + 1}/3`}
          </p>
          <p className="ui-muted">
            Modernizacija podiže bazne performanse za 20%, najviše do maksimuma kategorije, i podmlađuje naoružanje do 4 godine istrošenosti.
          </p>

          <div className="form-grid army-modal-grid">
            <ArmyWeaponModernizeNameField
              options={listModernizationNameOptions(modernizationSuggestions, stack)}
              plan={namePlan}
              value={name}
              isDisabled={isMaxModernized}
              onChange={setName}
            />

            <label>
              Količina za modernizaciju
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

          <div className="army-weapon-preview ui-muted">
            {!stack.isHoldingAggregated ? (
              <p>
                Cijena modernizacije po jedinici:{' '}
                <strong>{formatRoundedNumber(stack.modernizationUnitCost)}</strong>
              </p>
            ) : (
              <p>Cijena modernizacije po jedinici zavisi od izvornih stackova iz objedinjenog reda.</p>
            )}
            <p>
              Ukupna cijena: <strong>{formatRoundedNumber(modernizationCost)}</strong>
            </p>
            <p>
              {budgetOwner.budgetLabel ?? 'Budžet'} ({budgetOwner.name}):{' '}
              <strong>{formatRoundedNumber(availableBudget)}</strong>
            </p>
            <p className={hasEnoughBudget ? 'form-message success' : 'form-message error'}>
              Preostali budžet nakon modernizacije: {formatRoundedNumber(remainingBudget)}
            </p>
            {!isMaxModernized ? (
              <p>
                {gain ? <>Osobine: <strong>{gain.label}</strong>. </> : null}
                Naplaćuje se razlika vrijednosti prije i poslije poboljšanja
                {gain?.isOverLimit ? '; dio preko granice kategorije košta kao u novom modelu, tri do šest puta više.' : '.'}
              </p>
            ) : null}
            {gain?.hasGain === false ? (
              <p className="form-message error">
                Naoružanje je već na maksimumu svoje kategorije, pa modernizacija ne donosi ništa.
              </p>
            ) : null}
          </div>

          {priceError ? <p className="so-note is-error">{priceError}</p> : null}
          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}


        </form>
    </GameModal>
  );
}

export default ArmyWeaponModernizeModal;
