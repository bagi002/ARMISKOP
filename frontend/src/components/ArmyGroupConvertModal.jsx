import { useEffect, useMemo, useState } from 'react';
import { UNIT_TYPES } from '../../../shared/weapons/unitFormationPolicy.js';
import ArmyGroupConvertUnitsEditor from './ArmyGroupConvertUnitsEditor';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import {
  applyEvenConversionDistribution,
  applyEvenPersonnelSplit,
  buildGroupConversionPayload,
  createConversionUnitDraft,
  createGroupConversionDraft,
  resolveConversionDistributionSummary,
  resolvePersonnelSplitSum,
  validateGroupConversionDraft,
  validatePersonnelSplit
} from '../utils/armyGroupConversionUi';
import { DEFAULT_UNIT_TYPE, formatPersonnel } from '../utils/armyUnitStaffingUi';
import { suggestConversionUnitNames } from '../utils/armyGroupNamingUi';

function resolveInitialTargetType(group) {
  const type = group?.effectiveUnitType;
  return type && type !== 'mixed' ? type : DEFAULT_UNIT_TYPE;
}

function ArmyGroupConvertModal({ isOpen, group, conversionContext, armyGroups, isSaving, errorMessage, onClose, onSubmit }) {
  const [units, setUnits] = useState([]);
  const [targetUnitType, setTargetUnitType] = useState(DEFAULT_UNIT_TYPE);
  const sourcePersonnel = Number(group?.personnel ?? 0);

  const stacks = conversionContext?.directStacks ?? [];

  useEffect(() => {
    if (!isOpen || !group) {
      return;
    }

    if (group.type !== 'unit') {
      setTargetUnitType(resolveInitialTargetType(group));
      return;
    }

    const directStacks = conversionContext?.directStacks ?? [];
    const hasContent = directStacks.length > 0 || Number(group.personnel ?? 0) > 0;
    const initialUnits = hasContent ? createGroupConversionDraft(group.unitType ?? DEFAULT_UNIT_TYPE).units : [];
    setUnits(applyEvenConversionDistribution(applyEvenPersonnelSplit(initialUnits, Number(group.personnel ?? 0)), directStacks));
  }, [conversionContext?.directStacks, group, isOpen]);

  const distributionSummary = useMemo(() => resolveConversionDistributionSummary(units, stacks), [stacks, units]);
  const unitNameSuggestions = useMemo(() => suggestConversionUnitNames(armyGroups, group, units), [armyGroups, group, units]);

  if (!isOpen || !group) {
    return null;
  }

  const isUnitToHolding = group.type === 'unit';
  const validationError = isUnitToHolding
    ? validatePersonnelSplit(units, sourcePersonnel)
      || validateGroupConversionDraft(units, stacks, units.map((unit, index) => unit.name?.trim() || unitNameSuggestions[index] || ''))
    : '';
  const groupDisplayName = resolveArmyGroupDisplayName(group);

  const handleUnitFieldChange = (unitIndex, field, value) => {
    setUnits((previousUnits) => previousUnits.map((unit, index) => (index === unitIndex ? { ...unit, [field]: value } : unit)));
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
    setUnits((previousUnits) => [
      ...previousUnits,
      createConversionUnitDraft('', group.unitType ?? DEFAULT_UNIT_TYPE)
    ]);
  };

  const handleRemoveUnit = (unitIndex) => {
    setUnits((previousUnits) => previousUnits.filter((_unit, index) => index !== unitIndex));
  };

  const handleEvenDistribution = () => {
    setUnits((previousUnits) => applyEvenConversionDistribution(applyEvenPersonnelSplit(previousUnits, sourcePersonnel), stacks));
  };

  // Raspodjela po tablici zadrzava upisane ljude i tipove.
  const handleCapacityDistribution = () => {
    setUnits((previousUnits) => applyEvenConversionDistribution(previousUnits, stacks));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isUnitToHolding) {
      onSubmit({ targetType: 'unit', unitType: group.isReserve ? undefined : targetUnitType });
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
                Jedinica <strong>{groupDisplayName}</strong> postaje holding grupa. Naoruzanje se rasporedjuje u nove jedinice do
                njihove formacijske tablice; ono sto ne stane (kolona "U Rezervu") ide u Rezervu vojske.
              </p>
              <p className="muted-text">
                Ako je jedinica angazovana u bitci, borbu u toj bitci nastavljaju sve nove jedinice ovog holdinga.
              </p>

              <ArmyGroupConvertUnitsEditor
                units={units}
                stacks={stacks}
                distributionSummary={distributionSummary}
                isSaving={isSaving}
                nameSuggestions={unitNameSuggestions}
                sourcePersonnel={sourcePersonnel}
                personnelSum={resolvePersonnelSplitSum(units)}
                onUnitFieldChange={handleUnitFieldChange}
                onQuantityChange={handleQuantityChange}
                onAddUnit={handleAddUnit}
                onRemoveUnit={handleRemoveUnit}
                onEvenDistribution={handleEvenDistribution}
                onCapacityDistribution={handleCapacityDistribution}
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
              {group.isReserve ? null : (
                <label>
                  Tip nove jedinice (ljudstvo: {formatPersonnel(group.totalPersonnel)})
                  <select value={targetUnitType} onChange={(event) => setTargetUnitType(event.target.value)} disabled={isSaving}>
                    {UNIT_TYPES.map((type) => (
                      <option key={type.key} value={type.key}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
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
