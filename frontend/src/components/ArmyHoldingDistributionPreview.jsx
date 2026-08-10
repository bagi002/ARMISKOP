import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';

function ArmyHoldingDistributionPreview({
  unitGroups,
  distributionPlan,
  introMessage,
  emptyMessage,
  editable = false,
  onQuantityChange,
  onResetEvenDistribution,
  totalAssignedQuantity,
  totalQuantity
}) {
  const parsedTotalQuantity = Number(totalQuantity);
  const normalizedTotalQuantity = Number.isInteger(parsedTotalQuantity) && parsedTotalQuantity >= 0 ? parsedTotalQuantity : null;
  const normalizedAssignedQuantity =
    normalizedTotalQuantity === null ? null : Number(totalAssignedQuantity ?? 0);
  const hasMatchingTotal = normalizedTotalQuantity === null ? true : normalizedAssignedQuantity === normalizedTotalQuantity;

  return (
    <div className="army-distribution-preview">
      {unitGroups.length > 0 ? (
        <>
          <div className="army-distribution-header">
            <p>{introMessage}</p>
            {editable && onResetEvenDistribution ? (
              <button type="button" className="button ghost" onClick={onResetEvenDistribution}>
                Vrati ravnomerno
              </button>
            ) : null}
          </div>
          <ul className={editable ? 'army-distribution-list editable' : 'army-distribution-list'}>
            {distributionPlan.map((item) => (
              <li key={item.group.id} className="army-distribution-item">
                <span>{resolveArmyGroupDisplayName(item.group)}</span>
                {editable ? (
                  <input
                    type="number"
                    min={0}
                    step={1}
                    className="army-distribution-quantity-input"
                    value={item.quantity}
                    onChange={(event) => onQuantityChange?.(item.group.id, event.target.value)}
                  />
                ) : (
                  <strong>{item.quantity.toLocaleString('sr-RS')}</strong>
                )}
              </li>
            ))}
          </ul>
          {normalizedTotalQuantity !== null ? (
            <p className={hasMatchingTotal ? 'army-distribution-total ok' : 'army-distribution-total low'}>
              Raspodeljeno: <strong>{normalizedAssignedQuantity.toLocaleString('sr-RS')}</strong> /{' '}
              <strong>{normalizedTotalQuantity.toLocaleString('sr-RS')}</strong>
            </p>
          ) : null}
        </>
      ) : (
        <p className="form-message error">{emptyMessage}</p>
      )}
    </div>
  );
}

export default ArmyHoldingDistributionPreview;
