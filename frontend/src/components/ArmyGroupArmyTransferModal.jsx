import ArmyModalFooter from './army/ArmyModalFooter';
import { useId, useEffect, useMemo, useState } from 'react';
import ArmyTransferTargetPicker from './ArmyTransferTargetPicker';
import useArmyTransferTargets from '../hooks/useArmyTransferTargets';
import { resolveGroupTransferSummary, resolveHoldingGroupOptions } from '../utils/armyCrossTransferUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import GameModal from './ui/GameModal';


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
  const formId = useId();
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
    { key: 'weapons', label: 'Ukupno naoružanja', value: formatRoundedNumber(transferSummary.totalWeaponCount) },
    { key: 'points', label: 'Poeni', value: formatRoundedNumber(transferSummary.points) }
  ];
  const groupDisplayName = resolveArmyGroupDisplayName(group);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSaving || !targetArmyId) return;
    onSubmit({
      targetArmyId: Number(targetArmyId),
      targetParentGroupId: targetParentGroupId ? Number(targetParentGroupId) : null
    });
  };

  return (
    <GameModal isOpen eyebrow="Vojska" title={`Prebaci u drugu vojsku: ${groupDisplayName}`} onClose={onClose} className="army-modal-card"
      footer={<ArmyModalFooter formId={formId} isSaving={isSaving} disabled={!targetArmyId}
        label={'Prebaci u drugu vojsku'} summary={`${groupDisplayName} i cijelo podstablo → ${targets.targetArmy?.name ?? 'izaberi vojsku'}. Izvorna vojska gubi te jedinice i opremu.`} onClose={onClose} />}>

        <form id={formId} className="simulation-form" onSubmit={handleSubmit}>
          <p className="ui-muted">
            {group.type === 'holding' ? 'Holding grupa' : 'Jedinica'} <strong>{groupDisplayName}</strong> prebacuje se iz vojske{' '}
            <strong>{sourceArmy?.name}</strong> sa cijelim podstablom: svim podgrupama, jedinicama i njihovim naoružanjem.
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
            groupLabel="Nadređena holding grupa u ciljnoj vojsci"
            rootOptionLabel="(korenska grupa ciljne vojske)"
            groupEmptyMessage="Izabrana vojska nema holding grupa, pa će prebacena grupa postati korenska grupa te vojske."
          />

          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}


        </form>
    </GameModal>
  );
}

export default ArmyGroupArmyTransferModal;
