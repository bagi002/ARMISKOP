import { useEffect, useState } from 'react';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { armyGroupTypeOptions } from '../utils/simulationArmyDetailsUi';
import { createUnitStaffingDraft, resolveUnitStaffingPayload } from '../utils/armyUnitStaffingUi';
import ArmyUnitStaffingFields from './ArmyUnitStaffingFields';
import ArmyGroupNameField from './ArmyGroupNameField';
import { suggestGroupName } from '../utils/armyGroupNamingUi';
import { resolveBranchLabel } from '../../../shared/weapons/armyBranchPolicy.js';
import ArmyBranchField from './army/ArmyBranchField';

function ArmyGroupEditorModal({
  isOpen,
  mode,
  initialDraft,
  parentGroupOptions,
  targetGroup,
  armyGroups,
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

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setNaming({ name: initialDraft.name ?? '', nameIsAuto: mode === 'edit' ? Boolean(targetGroup?.nameIsAuto) : true });
    setBranchKind(mode === 'edit' ? targetGroup?.branchKind ?? '' : '');
    setType(initialDraft.type ?? 'unit');
    setParentGroupId(initialDraft.parentGroupId ? String(initialDraft.parentGroupId) : '');
    setStaffing(createUnitStaffingDraft(mode === 'edit' ? targetGroup : null));
  }, [initialDraft.name, initialDraft.parentGroupId, initialDraft.type, isOpen, mode, targetGroup]);

  if (!isOpen) {
    return null;
  }

  const isEditMode = mode === 'edit';
  const canBeBranch = type === 'holding' && !parentGroupId && !targetGroup?.isDefault;
  const activeBranch = canBeBranch ? branchKind : '';
  const selectedParent = parentGroupOptions.find((group) => String(group.id) === parentGroupId) ?? null;
  const isReserveZone = isEditMode && targetGroup?.isDefault ? true : Boolean(selectedParent?.isReserve);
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

    onSubmit({
      name: naming.nameIsAuto && !activeBranch ? templateName : naming.name.trim() || resolveBranchLabel(activeBranch),
      nameIsAuto: activeBranch ? false : naming.nameIsAuto,
      type,
      parentGroupId: parentGroupId ? Number(parentGroupId) : null,
      ...(type === 'holding' ? { branchKind: activeBranch } : {}),
      ...(type === 'unit' ? resolveUnitStaffingPayload(staffing, isReserveZone) : {})
    });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={isEditMode ? 'Izmeni grupu' : 'Kreiraj grupu'}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{isEditMode ? 'Izmeni grupu/jedinicu' : 'Kreiraj novu grupu/jedinicu'}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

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
              Nadredjena grupa
              <select value={parentGroupId} onChange={(event) => setParentGroupId(event.target.value)} disabled={Boolean(activeBranch)}>
                <option value="">(root nivo)</option>
                {parentGroupOptions.map((group) => (
                  <option key={group.id} value={group.id}>
                    {resolveArmyGroupDisplayName(group)}
                  </option>
                ))}
              </select>
            </label>

            {type === 'unit' ? (
              <ArmyUnitStaffingFields staffing={staffing} isReserveZone={isReserveZone} onChange={setStaffing} />
            ) : null}
          </div>

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving}>
              {isSaving ? 'Cuvanje...' : isEditMode ? 'Sacuvaj izmene' : 'Kreiraj grupu'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyGroupEditorModal;
