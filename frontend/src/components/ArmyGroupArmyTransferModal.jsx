import { useEffect, useMemo, useState } from 'react';
import ArmyTransferTargetPicker from './ArmyTransferTargetPicker';
import useArmyTransferTargets from '../hooks/useArmyTransferTargets';
import { resolveGroupTransferSummary, resolveHoldingGroupOptions } from '../utils/armyCrossTransferUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';

function ArmyGroupArmyTransferModal({
  isOpen,
  group,
  simulation,
  simulationId,
  sourceArmy,
  isSaving,
  errorMessage,
  onClose,
  onSubmit
}) {
  const [targetParentGroupId, setTargetParentGroupId] = useState('');
  const targets = useArmyTransferTargets(simulationId, simulation, sourceArmy?.id, isOpen);
  const { targetArmyGroups, targetArmyId } = targets;

  useEffect(() => {
    setTargetParentGroupId('');
  }, [targetArmyId]);

  const holdingGroupOptions = useMemo(() => resolveHoldingGroupOptions(targetArmyGroups), [targetArmyGroups]);
  const transferSummary = useMemo(
    () => resolveGroupTransferSummary(sourceArmy?.groups ?? [], group),
    [group, sourceArmy?.groups]
  );

  if (!isOpen || !group || !transferSummary) {
    return null;
  }

  const summaryStats = [
    { key: 'descendants', label: 'Podcvorova u podstablu', value: formatRoundedNumber(transferSummary.descendantCount) },
    { key: 'holdings', label: 'Holding grupa', value: formatRoundedNumber(transferSummary.holdingCount) },
    { key: 'units', label: 'Jedinica', value: formatRoundedNumber(transferSummary.unitCount) },
    { key: 'weapons', label: 'Ukupno naoruzanja', value: formatRoundedNumber(transferSummary.totalWeaponCount) },
    { key: 'points', label: 'Poeni', value: formatRoundedNumber(transferSummary.points) }
  ];
  const groupDisplayName = resolveArmyGroupDisplayName(group);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      targetArmyId: Number(targetArmyId),
      targetParentGroupId: targetParentGroupId ? Number(targetParentGroupId) : null
    });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Prebaci grupu u drugu vojsku"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Prebaci u drugu vojsku: {groupDisplayName}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <p className="muted-text">
            {group.type === 'holding' ? 'Holding grupa' : 'Jedinica'} <strong>{groupDisplayName}</strong> prebacuje se iz vojske{' '}
            <strong>{sourceArmy?.name}</strong> sa celim podstablom: svim podgrupama, jedinicama i njihovim naoruzanjem.
          </p>

          <div className="armyv3-detail-stats">
            {summaryStats.map((stat) => (
              <article key={stat.key} className="armyv3-detail-stat">
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
              </article>
            ))}
          </div>

          <ArmyTransferTargetPicker
            targets={targets}
            groupOptions={holdingGroupOptions}
            targetGroupId={targetParentGroupId}
            onTargetGroupChange={setTargetParentGroupId}
            groupLabel="Nadredjena holding grupa u ciljnoj vojsci"
            rootOptionLabel="(korenska grupa ciljne vojske)"
            groupEmptyMessage="Izabrana vojska nema holding grupa, pa ce prebacena grupa postati korenska grupa te vojske."
          />

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSaving || !targetArmyId}>
              {isSaving ? 'Cuvanje...' : 'Prebaci u drugu vojsku'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyGroupArmyTransferModal;
