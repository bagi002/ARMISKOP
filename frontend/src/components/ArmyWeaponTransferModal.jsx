import { useEffect, useMemo, useState } from 'react';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';

function resolveAvailableTargetGroups(groups, stack) {
  if (!stack) {
    return [];
  }

  if (!stack.isHoldingAggregated) {
    const sourceGroupId = Number(stack.groupId);
    return groups.filter((group) => Number(group.id) !== sourceGroupId);
  }

  const sourceGroupIds = new Set((stack.sourceStacks ?? []).map((sourceStack) => Number(sourceStack.groupId)));
  return groups.filter((group) => !sourceGroupIds.has(Number(group.id)));
}

function ArmyWeaponTransferModal({ isOpen, stack, groups, isSaving, errorMessage, onClose, onSubmit }) {
  const [targetGroupId, setTargetGroupId] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!isOpen || !stack) {
      return;
    }

    const availableGroups = resolveAvailableTargetGroups(groups, stack);
    const availableGroup = availableGroups[0] ?? null;
    setTargetGroupId(availableGroup ? String(availableGroup.id) : '');
    setQuantity(stack.quantity ?? 1);
  }, [groups, isOpen, stack]);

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
  const holdingDistributionDraft = useHoldingDistributionDraft(
    groups,
    selectedTargetGroup?.type === 'holding' ? selectedTargetGroup.id : null,
    normalizedQuantity
  );
  const hasValidHoldingTarget = selectedTargetGroup?.type === 'holding' ? holdingDistributionDraft.isValid : true;

  if (!isOpen || !stack) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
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
                {availableGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {resolveArmyGroupDisplayName(group)} {group.type === 'holding' ? '(holding)' : '(jedinica)'}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Kolicina
              <input type="number" min={1} max={stack.quantity} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            </label>
          </div>

          {selectedTargetGroup?.type === 'holding' ? (
            <ArmyHoldingDistributionPreview
              unitGroups={holdingDistributionDraft.unitGroups}
              distributionPlan={holdingDistributionDraft.distributionPlan}
              editable
              onQuantityChange={holdingDistributionDraft.updateUnitQuantity}
              onResetEvenDistribution={holdingDistributionDraft.resetEvenDistribution}
              totalAssignedQuantity={holdingDistributionDraft.totalAssignedQuantity}
              totalQuantity={normalizedQuantity}
              introMessage={`Prebacivanje u holding podrazumevano se rasporedjuje ravnomerno kroz ${holdingDistributionDraft.unitGroups.length} jedinica u njegovom podstablu. Po potrebi izmeni kolicine po jedinicama:`}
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
