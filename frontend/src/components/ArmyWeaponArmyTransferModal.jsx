import { useEffect, useMemo, useState } from 'react';
import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import ArmyTransferTargetPicker from './ArmyTransferTargetPicker';
import useArmyTransferTargets from '../hooks/useArmyTransferTargets';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import { resolveReserveMoveNote } from '../utils/armyReadinessUi';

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
    onSubmit({
      targetArmyId: Number(targetArmyId),
      targetGroupId: Number(targetGroupId),
      quantity: Number(quantity),
      holdingDistribution:
        selectedTargetGroup?.type === 'holding' ? holdingDistributionDraft.payloadDistribution : undefined
    });
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card army-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Prebaci naoruzanje u drugu vojsku"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Prebaci naoruzanje u drugu vojsku</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <p className="muted-text">
            {stack.name} ({stack.categoryLabel}) iz vojske <strong>{sourceArmy?.name}</strong> prebacuje se u izabranu grupu
            druge vojske. Naoruzanje zadrzava sve karakteristike, godinu kupovine i nivo modernizacije.
          </p>

          <ArmyTransferTargetPicker
            targets={targets}
            groupOptions={targetArmyGroups}
            targetGroupId={targetGroupId}
            onTargetGroupChange={setTargetGroupId}
            groupLabel="Ciljna grupa u ciljnoj vojsci"
            rootOptionLabel=""
            groupEmptyMessage="Izabrana vojska nema nijednu grupu u koju se naoruzanje moze prebaciti."
          />

          <div className="form-grid army-modal-grid">
            <label>
              Kolicina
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
              introMessage={`Prebacivanje u holding ciljne vojske podrazumevano se rasporedjuje ravnomerno kroz ${holdingDistributionDraft.unitGroups.length} jedinica u njegovom podstablu. Po potrebi izmeni kolicine po jedinicama:`}
              emptyMessage="Izabrani holding nema nijednu jedinicu u podstablu. Izaberi jedinicu ili holding koji ima jedinice."
            />
          ) : null}

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button
              type="submit"
              className="button primary"
              disabled={isSaving || !targetArmyId || !targetGroupId || !hasValidHoldingTarget}
            >
              {isSaving ? 'Cuvanje...' : 'Prebaci u drugu vojsku'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponArmyTransferModal;
