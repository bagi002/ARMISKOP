import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import LoadingState from './ui/LoadingState';

function resolveGroupOptionLabel(group) {
  const indent = '  '.repeat(Math.min(Number(group.depth ?? 0), 6));
  const typeLabel = group.type === 'holding' ? '(holding)' : '(jedinica)';

  return `${indent}${resolveArmyGroupDisplayName(group)} ${typeLabel}`;
}

function ArmyTransferTargetPicker({
  targets,
  groupOptions,
  targetGroupId,
  onTargetGroupChange,
  groupLabel,
  rootOptionLabel,
  groupEmptyMessage
}) {
  const { isLoadingTargetArmy, loadError, setTargetArmyId, targetArmyId, targetArmyOptions } = targets;
  const hasTargetArmy = Boolean(targetArmyId);
  const hasGroupOptions = groupOptions.length > 0;

  return (
    <>
      <div className="form-grid army-modal-grid">
        <label>
          Ciljna vojska
          <select value={targetArmyId} onChange={(event) => setTargetArmyId(event.target.value)}>
            <option value="">Izaberi ciljnu vojsku</option>
            {targetArmyOptions.map((army) => (
              <option key={army.id} value={army.id}>
                {army.name} - {army.stateName}
              </option>
            ))}
          </select>
        </label>

        <label>
          {groupLabel}
          <select
            value={targetGroupId}
            onChange={(event) => onTargetGroupChange(event.target.value)}
            disabled={!hasTargetArmy || isLoadingTargetArmy || (!hasGroupOptions && !rootOptionLabel)}
          >
            {rootOptionLabel ? <option value="">{rootOptionLabel}</option> : <option value="">Izaberi ciljnu grupu</option>}
            {groupOptions.map((group) => (
              <option key={group.id} value={group.id}>
                {resolveGroupOptionLabel(group)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {targetArmyOptions.length === 0 ? (
        <p className="ui-muted">U ovoj simulaciji ne postoji nijedna druga vojska u koju bi se transfer mogao izvrsiti.</p>
      ) : null}

      {isLoadingTargetArmy ? <LoadingState message="Ucitavanje strukture ciljne vojske..." /> : null}

      {!isLoadingTargetArmy && hasTargetArmy && !hasGroupOptions ? <p className="ui-muted">{groupEmptyMessage}</p> : null}

      {loadError ? <p className="so-note is-error">{loadError}</p> : null}
    </>
  );
}

export default ArmyTransferTargetPicker;
