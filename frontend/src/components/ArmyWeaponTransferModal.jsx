import { useEffect, useMemo, useState } from 'react';
import { resolveDescendantUnitGroups, resolveEvenDistributionPlan } from '../utils/armyWeaponTreeUi';
import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';

function ArmyWeaponTransferModal({ isOpen, stack, groups, isSaving, errorMessage, onClose, onSubmit }) {
  const [targetGroupId, setTargetGroupId] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!isOpen || !stack) {
      return;
    }

    const availableGroup = groups.find((group) => group.id !== stack.groupId);
    setTargetGroupId(availableGroup ? String(availableGroup.id) : '');
    setQuantity(stack.quantity ?? 1);
  }, [groups, isOpen, stack]);

  const sourceGroupId = Number(stack?.groupId ?? 0);
  const availableGroups = useMemo(() => groups.filter((group) => Number(group.id) !== sourceGroupId), [groups, sourceGroupId]);
  const sourceGroup = useMemo(() => groups.find((group) => Number(group.id) === sourceGroupId) ?? null, [groups, sourceGroupId]);
  const selectedTargetGroup = useMemo(
    () => groups.find((group) => Number(group.id) === Number(targetGroupId)) ?? null,
    [groups, targetGroupId]
  );
  const normalizedQuantity = useMemo(() => {
    const parsedQuantity = Number(quantity);
    return Number.isInteger(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 0;
  }, [quantity]);
  const targetDistribution = useMemo(() => {
    if (!selectedTargetGroup || selectedTargetGroup.type !== 'holding') {
      return {
        unitGroups: [],
        plan: []
      };
    }

    const unitGroups = resolveDescendantUnitGroups(groups, selectedTargetGroup.id);
    const plan = resolveEvenDistributionPlan(normalizedQuantity, unitGroups);

    return {
      unitGroups,
      plan
    };
  }, [groups, normalizedQuantity, selectedTargetGroup]);
  const hasValidHoldingTarget = selectedTargetGroup?.type === 'holding' ? targetDistribution.unitGroups.length > 0 : true;

  if (!isOpen || !stack) {
    return null;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      targetGroupId: Number(targetGroupId),
      quantity: Number(quantity)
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
          <p className="muted-text">
            {stack.name} ({stack.categoryLabel}) trenutno se nalazi u grupi{' '}
            <strong>{sourceGroup?.name ?? `#${stack.groupId}`}</strong>.
          </p>

          <div className="form-grid army-modal-grid">
            <label>
              Ciljna grupa
              <select value={targetGroupId} onChange={(event) => setTargetGroupId(event.target.value)}>
                <option value="">Izaberi ciljnu grupu</option>
                {availableGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name} {group.type === 'holding' ? '(holding)' : '(jedinica)'}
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
              unitGroups={targetDistribution.unitGroups}
              distributionPlan={targetDistribution.plan}
              introMessage={`Prebacivanje u holding se ravnomerno rasporedjuje kroz ${targetDistribution.unitGroups.length} jedinica u njegovom podstablu:`}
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
