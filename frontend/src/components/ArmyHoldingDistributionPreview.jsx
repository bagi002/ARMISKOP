import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { GameButton } from './ui';


function ArmyHoldingDistributionPreview({
  unitGroups,
  distributionPlan,
  introMessage,
  emptyMessage,
  editable = false,
  onQuantityChange,
  onResetEvenDistribution,
  distributionTemplates = [],
  onApplyDistributionTemplate,
  existingCategoryLabel,
  showUnitPoints = false,
  showUnitRoom = false,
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
            {editable && distributionTemplates.length > 0 && onApplyDistributionTemplate ? (
              <div className="army-distribution-templates" aria-label="Šabloni raspodjele">
                <span>Šabloni:</span>
                {distributionTemplates.map((template) => (
                  <GameButton variant="ghost" key={template.value} title={template.title} onClick={() => onApplyDistributionTemplate(template.value)}
                  >
                    {template.label}
                  </GameButton>
                ))}
              </div>
            ) : editable && onResetEvenDistribution ? (
              <GameButton variant="ghost" onClick={onResetEvenDistribution}>
                Vrati ravnomerno
              </GameButton>
            ) : null}
          </div>
          <ul className={editable ? 'army-distribution-list editable' : 'army-distribution-list'}>
            {distributionPlan.map((item) => (
              <li key={item.group.id} className="army-distribution-item">
                <span className="army-distribution-unit-info">
                  <span>{resolveArmyGroupDisplayName(item.group)}</span>
                  {existingCategoryLabel ? (
                    <small>
                      Trenutno u kategoriji {existingCategoryLabel}:{' '}
                      <strong>{Number(item.existingCategoryQuantity ?? 0).toLocaleString('sr-RS')}</strong>
                    </small>
                  ) : null}
                  {showUnitRoom && Number.isFinite(item.room) ? (
                    <small className={item.room > 0 ? '' : 'army-distribution-initial-zero'}>
                      {item.room > 0 ? <>Slobodno mjesto: <strong>{Number(item.room).toLocaleString('sr-RS')}</strong></> : 'Nema mjesta po formacijskoj tablici'}
                    </small>
                  ) : null}
                  {showUnitPoints ? (
                    <small>
                      Poeni jedinice: <strong>{formatRoundedNumber(item.group.points ?? 0)}</strong>
                    </small>
                  ) : null}
                  {item.isInitiallyZero ? (
                    <small className="army-distribution-initial-zero">Izvor transfera — inicijalno 0, ručna izmjena je dozvoljena</small>
                  ) : null}
                </span>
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
              Raspodijeljeno: <strong>{normalizedAssignedQuantity.toLocaleString('sr-RS')}</strong> /{' '}
              <strong>{normalizedTotalQuantity.toLocaleString('sr-RS')}</strong>
            </p>
          ) : null}
        </>
      ) : (
        <p className="so-note is-error">{emptyMessage}</p>
      )}
    </div>
  );
}

export default ArmyHoldingDistributionPreview;
