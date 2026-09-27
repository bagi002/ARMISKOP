import { useEffect, useMemo, useState } from 'react';
import ArmyGroupConvertUnitsEditor from './ArmyGroupConvertUnitsEditor';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import {
  applyEvenConversionDistribution,
  buildGroupConversionPayload,
  createConversionUnitDraft,
  createGroupConversionDraft,
  resolveConversionDistributionSummary,
  validateGroupConversionDraft
} from '../utils/armyGroupConversionUi';

function ArmyGroupConvertModal({ isOpen, group, conversionContext, isSaving, errorMessage, onClose, onSubmit }) {
  const [units, setUnits] = useState([]);

  const stacks = conversionContext?.directStacks ?? [];

  useEffect(() => {
    if (!isOpen || !group || group.type !== 'unit') {
      return;
    }

    const directStacks = conversionContext?.directStacks ?? [];
    const initialUnits = directStacks.length > 0 ? createGroupConversionDraft(group.name).units : [];
    setUnits(applyEvenConversionDistribution(initialUnits, directStacks));
  }, [conversionContext?.directStacks, group, isOpen]);

  const distributionSummary = useMemo(() => resolveConversionDistributionSummary(units, stacks), [stacks, units]);

  if (!isOpen || !group) {
    return null;
  }

  const isUnitToHolding = group.type === 'unit';
  const validationError = isUnitToHolding ? validateGroupConversionDraft(units, stacks) : '';
  const groupDisplayName = resolveArmyGroupDisplayName(group);

  const handleUnitNameChange = (unitIndex, name) => {
    setUnits((previousUnits) => previousUnits.map((unit, index) => (index === unitIndex ? { ...unit, name } : unit)));
  };

  const handleQuantityChange = (unitIndex, stackId, value) => {
    const parsedQuantity = Number(value);
    const normalizedQuantity = Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 0;

    setUnits((previousUnits) =>
      previousUnits.map((unit, index) =>
        index === unitIndex
          ? { ...unit, quantitiesByStackId: { ...unit.quantitiesByStackId, [stackId]: normalizedQuantity } }
          : unit
      )
    );
  };

  const handleAddUnit = () => {
    setUnits((previousUnits) => [...previousUnits, createConversionUnitDraft(`${group.name} - ${previousUnits.length + 1}. jedinica`)]);
  };

  const handleRemoveUnit = (unitIndex) => {
    setUnits((previousUnits) => previousUnits.filter((_unit, index) => index !== unitIndex));
  };

  const handleEvenDistribution = () => {
    setUnits((previousUnits) => applyEvenConversionDistribution(previousUnits, stacks));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isUnitToHolding) {
      onSubmit({ targetType: 'unit' });
      return;
    }

    onSubmit(buildGroupConversionPayload(units));
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card army-conversion-card"
        role="dialog"
        aria-modal="true"
        aria-label="Promena tipa cvora"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{isUnitToHolding ? 'Pretvori jedinicu u holding grupu' : 'Pretvori holding grupu u jedinicu'}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          {isUnitToHolding ? (
            <>
              <p className="muted-text">
                Jedinica <strong>{groupDisplayName}</strong> postaje holding grupa. Njeno naoruzanje mora u celosti preci u nove
                jedinice koje se formiraju ispod nje.
              </p>
              <p className="muted-text">
                Ako je jedinica angazovana u bitci, borbu u toj bitci nastavljaju sve nove jedinice ovog holdinga.
              </p>

              <ArmyGroupConvertUnitsEditor
                units={units}
                stacks={stacks}
                distributionSummary={distributionSummary}
                isSaving={isSaving}
                onUnitNameChange={handleUnitNameChange}
                onQuantityChange={handleQuantityChange}
                onAddUnit={handleAddUnit}
                onRemoveUnit={handleRemoveUnit}
                onEvenDistribution={handleEvenDistribution}
              />
            </>
          ) : (
            <>
              <p className="muted-text">
                Holding grupa <strong>{groupDisplayName}</strong> postaje jedinica.
              </p>
              <p className="form-message error">
                Svo naoruzanje iz podstabla ({formatRoundedNumber(conversionContext?.subtreeWeaponCount ?? 0)} komada) bice
                upijeno u ovu jedinicu, a svi podcvorovi ({formatRoundedNumber(conversionContext?.descendantGroupCount ?? 0)})
                bice trajno obrisani.
              </p>
            </>
          )}

          {validationError ? <p className="form-message error">{validationError}</p> : null}
          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving || Boolean(validationError)}>
              {isSaving ? 'Cuvanje...' : isUnitToHolding ? 'Potvrdi pretvaranje u holding' : 'Potvrdi pretvaranje u jedinicu'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyGroupConvertModal;
