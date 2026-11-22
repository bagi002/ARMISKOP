import ArmyModalFooter from './army/ArmyModalFooter';
import { useId, useEffect, useMemo, useState } from 'react';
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
import GameModal from './ui/GameModal';


function resolveInitialTargetType(group) {
  const type = group?.effectiveUnitType;
  return type && type !== 'mixed' ? type : DEFAULT_UNIT_TYPE;
}

function ArmyGroupConvertModal({ isOpen, group, conversionContext, armyGroups, isSaving, errorMessage, onClose, onSubmit }) {
  const formId = useId();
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
    if (isSaving || Boolean(validationError)) return;

    if (!isUnitToHolding) {
      onSubmit({ targetType: 'unit', unitType: group.isReserve ? undefined : targetUnitType });
      return;
    }

    onSubmit(buildGroupConversionPayload(units));
  };

  return (
    <GameModal isOpen eyebrow="Vojska" title={isUnitToHolding ? 'Pretvori jedinicu u holding grupu' : 'Pretvori holding grupu u jedinicu'} onClose={onClose} className="army-modal-card army-conversion-card"
      footer={<ArmyModalFooter formId={formId} isSaving={isSaving} disabled={Boolean(validationError)}
        label={isUnitToHolding ? 'Potvrdi pretvaranje u holding' : 'Potvrdi pretvaranje u jedinicu'} summary={isUnitToHolding ? `${groupDisplayName} → ${units.length} novih jedinica; oprema preko kapaciteta ide u Rezervu.` : `${groupDisplayName} → jedinica; podcvorovi se brisu i oprema se objedinjuje.`} onClose={onClose} />}>

        <form id={formId} className="simulation-form" onSubmit={handleSubmit}>
          {isUnitToHolding ? (
            <>
              <p className="ui-muted">
                Jedinica <strong>{groupDisplayName}</strong> postaje holding grupa. Naoruzanje se rasporedjuje u nove jedinice do
                njihove formacijske tablice; ono sto ne stane (kolona "U Rezervu") ide u Rezervu vojske.
              </p>
              <p className="ui-muted">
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
              <p className="ui-muted">
                Holding grupa <strong>{groupDisplayName}</strong> postaje jedinica.
              </p>
              <p className="so-note is-error">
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

          {validationError ? <p className="so-note is-error">{validationError}</p> : null}
          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}


        </form>
    </GameModal>
  );
}

export default ArmyGroupConvertModal;
