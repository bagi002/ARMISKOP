import { useEffect, useMemo, useState } from 'react';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import ArmyGroupTargetOptions from './ArmyGroupTargetOptions';
import ArmyTransferQuickTargets from './army/ArmyTransferQuickTargets';
import { rememberRecentTargetId } from '../utils/armyQuickTransferUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { resolveReserveMoveNote } from '../utils/armyReadinessUi';
import { holdingDistributionTemplateOptions } from '../utils/armyHoldingDistributionUi';
import { resolveAvailableTargetGroups, resolveSendingGroupIds } from '../utils/armyWeaponTransferUi';

// initialTargetGroupId dolazi iz prevlacenja reda na stablo; precice cilja i kolicine su iz REQ-SW-484.
function ArmyWeaponTransferModal({ isOpen, stack, groups, armyId, reserveGroupId = null, initialTargetGroupId = null, isSaving, errorMessage, onClose, onSubmit }) {
  const [targetGroupId, setTargetGroupId] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!isOpen || !stack) {
      return;
    }

    const availableGroups = resolveAvailableTargetGroups(groups, stack);
    const availableGroup = availableGroups.find((group) => Number(group.id) === Number(initialTargetGroupId)) ?? availableGroups[0] ?? null;
    setTargetGroupId(availableGroup ? String(availableGroup.id) : '');
    setQuantity(stack.quantity ?? 1);
  }, [groups, initialTargetGroupId, isOpen, stack]);

  const sourceGroupId = Number(stack?.groupId ?? 0);
  const availableGroups = useMemo(() => resolveAvailableTargetGroups(groups, stack), [groups, stack]);
  const sourceGroup = useMemo(() => groups.find((group) => Number(group.id) === sourceGroupId) ?? null, [groups, sourceGroupId]);
  const sourceGroupCount = useMemo(() => {
    if (!stack?.isHoldingAggregated) {
      return 0;
    }

    return new Set((stack.sourceStacks ?? []).map((sourceStack) => Number(sourceStack.groupId))).size;
  }, [stack]);
  const selectedTargetGroup = useMemo(
    () => groups.find((group) => Number(group.id) === Number(targetGroupId)) ?? null,
    [groups, targetGroupId]
  );
  const normalizedQuantity = useMemo(() => {
    const parsedQuantity = Number(quantity);
    return Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 0;
  }, [quantity]);
  const sendingGroupIds = useMemo(
    () => resolveSendingGroupIds(stack, normalizedQuantity),
    [normalizedQuantity, stack]
  );
  const holdingDistributionDraft = useHoldingDistributionDraft(
    groups,
    selectedTargetGroup?.type === 'holding' ? selectedTargetGroup.id : null,
    normalizedQuantity,
    stack?.category,
    sendingGroupIds
  );
  const hasValidHoldingTarget = selectedTargetGroup?.type === 'holding' ? holdingDistributionDraft.isValid : true;
  const reserveMoveNote = resolveReserveMoveNote(stack, selectedTargetGroup);

  if (!isOpen || !stack) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    rememberRecentTargetId(armyId, targetGroupId);
    onSubmit({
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
        aria-label="Prebaci naoruzanje"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Prebaci naoruzanje</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSaving}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          {stack.isHoldingAggregated ? (
            <p className="muted-text">
              {stack.name} ({stack.categoryLabel}) je objedinjeni prikaz i trenutno je rasporedjen kroz{' '}
              <strong>{sourceGroupCount.toLocaleString('sr-RS')} jedinica</strong> holding podstabla.
            </p>
          ) : (
            <p className="muted-text">
              {stack.name} ({stack.categoryLabel}) trenutno se nalazi u grupi{' '}
              <strong>{sourceGroup ? resolveArmyGroupDisplayName(sourceGroup) : `#${stack.groupId}`}</strong>.
            </p>
          )}

          <div className="form-grid army-modal-grid">
            <label>
              Ciljna grupa
              <select value={targetGroupId} onChange={(event) => setTargetGroupId(event.target.value)}>
                <option value="">Izaberi ciljnu grupu</option>
                <ArmyGroupTargetOptions groups={availableGroups} />
              </select>
            </label>

            <label>
              Kolicina
              <span className="army-quantity-field">
                <input type="number" min={1} max={stack.quantity} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                <button type="button" className="army-quick-chip" onClick={() => setQuantity(stack.quantity)}>Sve</button>
                <button type="button" className="army-quick-chip" onClick={() => setQuantity(Math.max(1, Math.ceil(Number(stack.quantity) / 2)))}>Pola</button>
              </span>
            </label>
          </div>

          <ArmyTransferQuickTargets armyId={armyId} groups={availableGroups} reserveGroupId={reserveGroupId} targetGroupId={targetGroupId} onPick={setTargetGroupId} />

          {reserveMoveNote ? <p className="form-message army-reserve-move-note">{reserveMoveNote}</p> : null}

          {selectedTargetGroup?.type === 'holding' ? (
            <ArmyHoldingDistributionPreview
              unitGroups={holdingDistributionDraft.unitGroups}
              distributionPlan={holdingDistributionDraft.distributionPlan}
              editable
              onQuantityChange={holdingDistributionDraft.updateUnitQuantity}
              onResetEvenDistribution={holdingDistributionDraft.resetEvenDistribution}
              distributionTemplates={holdingDistributionTemplateOptions}
              onApplyDistributionTemplate={holdingDistributionDraft.applyDistributionTemplate}
              existingCategoryLabel={stack.categoryLabel ?? stack.category}
              showUnitPoints
              totalAssignedQuantity={holdingDistributionDraft.totalAssignedQuantity}
              totalQuantity={normalizedQuantity}
              introMessage={`Prebacivanje u holding inicijalno rasporedjuje kolicinu kroz ${holdingDistributionDraft.defaultRecipientUnitGroups.length} drugih jedinica. Jedinica koja salje pocinje sa 0, ali se svaka kolicina moze rucno izmeniti:`}
              emptyMessage="Izabrani holding nema nijednu jedinicu u podstablu. Izaberi jedinicu ili holding koji ima jedinice."
            />
          ) : null}

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button
              type="submit"
              className="button primary"
              disabled={isSaving || availableGroups.length === 0 || !targetGroupId || !hasValidHoldingTarget}
            >
              {isSaving ? 'Cuvanje...' : 'Prebaci'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ArmyWeaponTransferModal;
