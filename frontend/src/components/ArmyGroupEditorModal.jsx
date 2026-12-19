import { useEffect, useState } from 'react';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { armyGroupTypeOptions } from '../utils/simulationArmyDetailsUi';
import { createUnitStaffingDraft, resolveUnitStaffingPayload } from '../utils/armyUnitStaffingUi';
import ArmyUnitStaffingFields from './ArmyUnitStaffingFields';
import ArmyGroupNameField from './ArmyGroupNameField';
import { suggestGroupName } from '../utils/armyGroupNamingUi';
import { resolveBranchLabel } from '../../../shared/weapons/armyBranchPolicy.js';
import ArmyBranchField from './army/ArmyBranchField';
import ArmyUnitRankField from './army/ArmyUnitRankField';
import ArmyMobilizationCityField from './army/ArmyMobilizationCityField';
import { DEFAULT_ELITE_LEVEL } from '../../../shared/weapons/unitElitePolicy.js';
import GameModal from './ui/GameModal';
import { GameButton } from './ui';


function ArmyGroupEditorModal({
  isOpen,
  mode,
  initialDraft,
  parentGroupOptions,
  targetGroup,
  armyGroups,
  mobilizationCities = [],
  isSaving,
  errorMessage,
  onClose,
  onSubmit
}) {
  const [naming, setNaming] = useState({ name: '', nameIsAuto: true });
  const [type, setType] = useState('unit');
  const [parentGroupId, setParentGroupId] = useState('');
  const [staffing, setStaffing] = useState(() => createUnitStaffingDraft(null));
  const [branchKind, setBranchKind] = useState('');
  const [count, setCount] = useState('1');
  const [eliteLevel, setEliteLevel] = useState(String(DEFAULT_ELITE_LEVEL));
  const [cityId, setCityId] = useState('');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setNaming({ name: initialDraft.name ?? '', nameIsAuto: mode === 'edit' ? Boolean(targetGroup?.nameIsAuto) : true });
    setCount('1');
    setCityId(initialDraft.cityId ? String(initialDraft.cityId) : '');
    setBranchKind(mode === 'edit' ? targetGroup?.branchKind ?? '' : '');
    setEliteLevel(String(DEFAULT_ELITE_LEVEL));
    setType(initialDraft.type ?? 'unit');
    setParentGroupId(initialDraft.parentGroupId ? String(initialDraft.parentGroupId) : '');
    setStaffing(createUnitStaffingDraft(mode === 'edit' ? targetGroup : null));
  }, [initialDraft.cityId, initialDraft.name, initialDraft.parentGroupId, initialDraft.type, isOpen, mode, targetGroup]);

  if (!isOpen) {
    return null;
  }

  const isEditMode = mode === 'edit';
  const canBeBranch = type === 'holding' && !parentGroupId && !targetGroup?.isDefault;
  const activeBranch = canBeBranch ? branchKind : '';
  const selectedParent = parentGroupOptions.find((group) => String(group.id) === parentGroupId) ?? null;
  const isReserveZone = isEditMode && targetGroup?.isDefault ? true : Boolean(selectedParent?.isReserve);
  const canPickCity = type === 'unit' && !isEditMode && !isReserveZone && mobilizationCities.length > 0;
  const staffingDraft = type === 'unit' ? resolveUnitStaffingPayload(staffing, isReserveZone) : {};
  const templateName = (targetGroup?.isDefault && isEditMode) || activeBranch
    ? ''
    : suggestGroupName(
      armyGroups,
      { type, parentGroupId, unitType: staffingDraft.unitType ?? targetGroup?.unitType, personnel: staffingDraft.personnel ?? targetGroup?.personnel },
      isEditMode ? targetGroup?.id ?? null : null
    );

  const handleSubmit = (event) => {
    event.preventDefault();

    const bulkCount = !isEditMode && type === 'unit' ? Math.max(1, Math.floor(Number(count) || 1)) : 1;
    onSubmit({
      ...(bulkCount > 1 ? { count: bulkCount } : {}),
      name: (naming.nameIsAuto || bulkCount > 1) && !activeBranch ? templateName : naming.name.trim() || resolveBranchLabel(activeBranch),
      nameIsAuto: activeBranch ? false : naming.nameIsAuto || bulkCount > 1,
      type,
      parentGroupId: parentGroupId ? Number(parentGroupId) : null,
      ...(type === 'holding' ? { branchKind: activeBranch } : {}),
      ...(type === 'unit' ? resolveUnitStaffingPayload(staffing, isReserveZone) : {}),
      ...(type === 'unit' && !isEditMode ? { eliteLevel: Number(eliteLevel) } : {}),
      ...(canPickCity && cityId ? { cityId: Number(cityId) } : {})
    });
  };

  return (
    <GameModal isOpen eyebrow="Vojska" title={isEditMode ? 'Izmijeni grupu/jedinicu' : 'Kreiraj novu grupu/jedinicu'} onClose={onClose} className="army-modal-card">

        <form className="simulation-form" onSubmit={handleSubmit}>
          <div className="form-grid army-modal-grid">
            <ArmyGroupNameField
              name={naming.name}
              nameIsAuto={naming.nameIsAuto && Boolean(templateName)}
              templateName={templateName}
              isSaving={isSaving}
              onChange={setNaming}
            />

            <label>
              Tip
              <select value={type} onChange={(event) => setType(event.target.value)} disabled={isEditMode}>
                {armyGroupTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {canBeBranch ? (
              <ArmyBranchField
                value={branchKind}
                isSaving={isSaving}
                onChange={(kind) => {
                  setBranchKind(kind);
                  if (kind && (naming.nameIsAuto || !naming.name.trim())) setNaming({ name: resolveBranchLabel(kind), nameIsAuto: false });
                }}
              />
            ) : null}

            <label>
              Nadređena grupa
              <select value={parentGroupId} onChange={(event) => setParentGroupId(event.target.value)} disabled={Boolean(activeBranch)}>
                <option value="">(root nivo)</option>
                {parentGroupOptions.map((group) => (
                  <option key={group.id} value={group.id}>
                    {resolveArmyGroupDisplayName(group)}
                  </option>
                ))}
              </select>
            </label>

            {type === 'unit' && !isEditMode ? (
              <label>
                Broj jedinica (1-20, nazivi po šablonu sa rednim brojem)
                <input type="number" min={1} max={20} step={1} value={count} onChange={(event) => setCount(event.target.value)} />
              </label>
            ) : null}
            {type === 'unit' && !isEditMode ? <ArmyUnitRankField value={eliteLevel} isSaving={isSaving} onChange={setEliteLevel} /> : null}

            {canPickCity ? (
              <ArmyMobilizationCityField value={cityId} cities={mobilizationCities} isSaving={isSaving} onChange={setCityId} />
            ) : null}

            {type === 'unit' ? (
              <ArmyUnitStaffingFields staffing={staffing} isReserveZone={isReserveZone} onChange={setStaffing} />
            ) : null}
          </div>

          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}

          <div className="form-actions">
            <GameButton variant="primary" type="submit" disabled={isSaving}>
              {isSaving ? 'Čuvanje...' : isEditMode ? 'Sačuvaj izmjene' : 'Kreiraj grupu'}
            </GameButton>
          </div>
        </form>
    </GameModal>
  );
}

export default ArmyGroupEditorModal;
