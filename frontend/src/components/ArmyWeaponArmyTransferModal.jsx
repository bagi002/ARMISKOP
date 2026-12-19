import ArmyModalFooter from './army/ArmyModalFooter';
import { useId, useEffect, useMemo, useState } from 'react';
import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import ArmyTransferTargetPicker from './ArmyTransferTargetPicker';
import useArmyTransferTargets from '../hooks/useArmyTransferTargets';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import { resolveReserveMoveNote } from '../utils/armyReadinessUi';
import GameModal from './ui/GameModal';


function ArmyWeaponArmyTransferModal({
  isOpen,
  stack,
  simulation,
  simulationId,
  sourceArmy,
  isSaving,
  errorMessage,
  onClose,
  onSubmit
}) {
  const formId = useId();
  const [targetGroupId, setTargetGroupId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const targets = useArmyTransferTargets(simulationId, simulation, sourceArmy?.id, isOpen);
  const { targetArmyGroups, targetArmyId } = targets;

  useEffect(() => {
    if (!isOpen || !stack) {
      return;
    }

    setQuantity(stack.quantity ?? 1);
  }, [isOpen, stack]);

  useEffect(() => {
    setTargetGroupId('');
  }, [targetArmyId]);

  const selectedTargetGroup = useMemo(
    () => targetArmyGroups.find((group) => Number(group.id) === Number(targetGroupId)) ?? null,
    [targetArmyGroups, targetGroupId]
  );
  const normalizedQuantity = useMemo(() => {
    const parsedQuantity = Number(quantity);
    return Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 0;
  }, [quantity]);
  const holdingDistributionDraft = useHoldingDistributionDraft(
    targetArmyGroups,
    selectedTargetGroup?.type === 'holding' ? selectedTargetGroup.id : null,
    normalizedQuantity
  );
  const hasValidHoldingTarget = selectedTargetGroup?.type === 'holding' ? holdingDistributionDraft.isValid : true;
  const reserveMoveNote = resolveReserveMoveNote(stack, selectedTargetGroup);

  if (!isOpen || !stack) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isSaving || !targetArmyId || !targetGroupId || !hasValidHoldingTarget || normalizedQuantity < 1 || normalizedQuantity > Number(stack.quantity)) return;
    onSubmit({
      targetArmyId: Number(targetArmyId),
      targetGroupId: Number(targetGroupId),
      quantity: Number(quantity),
      holdingDistribution:
        selectedTargetGroup?.type === 'holding' ? holdingDistributionDraft.payloadDistribution : undefined
    });
  };

  return (
    <GameModal isOpen eyebrow="Vojska" title="Prebaci naoružanje u drugu vojsku" onClose={onClose} className="army-modal-card"
      footer={<ArmyModalFooter formId={formId} isSaving={isSaving} disabled={!targetArmyId || !targetGroupId || !hasValidHoldingTarget || normalizedQuantity < 1 || normalizedQuantity > Number(stack.quantity)}
        label={'Prebaci u drugu vojsku'} summary={`${normalizedQuantity} kom. → ${targets.targetArmy?.name ?? 'izaberi vojsku'} / ${selectedTargetGroup?.name ?? 'izaberi grupu'}. Karakteristike ostaju iste.`} onClose={onClose} />}>

        <form id={formId} className="simulation-form" onSubmit={handleSubmit}>
          <p className="ui-muted">
            {stack.name} ({stack.categoryLabel}) iz vojske <strong>{sourceArmy?.name}</strong> prebacuje se u izabranu grupu
            druge vojske. Naoružanje zadržava sve karakteristike, godinu kupovine i nivo modernizacije.
          </p>

          <ArmyTransferTargetPicker
            targets={targets}
            groupOptions={targetArmyGroups}
            targetGroupId={targetGroupId}
            onTargetGroupChange={setTargetGroupId}
            groupLabel="Ciljna grupa u ciljnoj vojsci"
            rootOptionLabel=""
            groupEmptyMessage="Izabrana vojska nema nijednu grupu u koju se naoružanje može prebaciti."
          />

          <div className="form-grid army-modal-grid">
            <label>
              Količina
              <input
                type="number"
                min={1}
                max={stack.quantity}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </label>
          </div>

          {reserveMoveNote ? <p className="form-message army-reserve-move-note">{reserveMoveNote}</p> : null}

          {selectedTargetGroup?.type === 'holding' ? (
            <ArmyHoldingDistributionPreview
              unitGroups={holdingDistributionDraft.unitGroups}
              distributionPlan={holdingDistributionDraft.distributionPlan}
              editable
              onQuantityChange={holdingDistributionDraft.updateUnitQuantity}
              onResetEvenDistribution={holdingDistributionDraft.resetEvenDistribution}
              totalAssignedQuantity={holdingDistributionDraft.totalAssignedQuantity}
              totalQuantity={normalizedQuantity}
              introMessage={`Prebacivanje u holding ciljne vojske podrazumijevano se raspoređuje ravnomerno kroz ${holdingDistributionDraft.unitGroups.length} jedinica u njegovom podstablu. Po potrebi izmijeni količine po jedinicama:`}
              emptyMessage="Izabrani holding nema nijednu jedinicu u podstablu. Izaberi jedinicu ili holding koji ima jedinice."
            />
          ) : null}

          {errorMessage ? <p className="so-note is-error">{errorMessage}</p> : null}


        </form>
    </GameModal>
  );
}

export default ArmyWeaponArmyTransferModal;
