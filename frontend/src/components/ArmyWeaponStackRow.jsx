import {
  MAX_MODERNIZATION_LEVEL,
  resolveConditionLabel,
  resolveModernizationPips,
  resolvePurchaseYearLabel,
  resolveStackLocationLabel,
  resolveStackTotalPoints,
  resolveStackUnitPoints
} from '../utils/armyWeaponStackPresentationUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveReadinessBadge, resolveShortReadinessLabel } from '../utils/armyReadinessUi';

function resolveQuantityShare(quantity, maxQuantity) {
  if (maxQuantity <= 0) return 0;
  return Math.max(4, Math.round((quantity / maxQuantity) * 100));
}

// Red tipa naoruzanja u jednoj liniji; ceo red otvara bocni panel sa akcijama (REQ-SW-271).
function ArmyWeaponStackRow({ stack, groupNameById, hideReadiness = false, isSelected = false, maxQuantity, onSelect }) {
  const modernizationLevel = Number(stack.modernizationLevel ?? 0);
  const quantity = Number(stack.quantity ?? 0);
  const readinessBadge = resolveReadinessBadge(stack);
  const isActive = (stack.readiness ?? 'active') === 'active';
  const isActionable = Boolean(stack.actionStack ?? stack);
  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <tr
      className={`armyv3-stack-row is-clickable${isActive ? '' : ' is-not-active'}${isSelected ? ' is-selected' : ''}`}
      tabIndex={isActionable ? 0 : undefined}
      title={isActive ? 'Klikni za detalje i akcije' : `${readinessBadge.label} · klikni za detalje i akcije`}
      onClick={isActionable ? onSelect : undefined}
      onKeyDown={isActionable ? onKeyDown : undefined}
    >
      <td>
        <div className="armyv3-stack-name">
          <strong>{stack.name}</strong>
          <span className="armyv3-mod-pips" aria-label={`Modernizacija ${modernizationLevel}/${MAX_MODERNIZATION_LEVEL}`}>
            {resolveModernizationPips(modernizationLevel).map((isFilled, pipIndex) => (
              <span key={`${stack.id}-pip-${pipIndex}`} className={isFilled ? 'is-filled' : ''} aria-hidden="true" />
            ))}
          </span>
          {isActive || hideReadiness ? null : (
            <span className={`army-readiness-badge ${readinessBadge.tone}`}>{resolveShortReadinessLabel(stack)}</span>
          )}
        </div>
      </td>
      <td className="armyv3-stack-location">
        <span className="armyv3-stack-location-text" title={resolveStackLocationLabel(stack, groupNameById)}>
          {stack.isHoldingAggregated && Number(stack.sourceGroupCount ?? 0) > 1
            ? `${formatRoundedNumber(stack.sourceGroupCount)} jedinica`
            : resolveStackLocationLabel(stack, groupNameById)}
        </span>
        {stack.isHoldingAggregated ? <span className="armyv3-stack-merged" aria-label="objedinjeno iz vise izvora">⧉</span> : null}
      </td>
      <td className="is-numeric">
        <div className="armyv3-quantity-cell">
          <strong>{formatRoundedNumber(quantity)}</strong>
          <span className="armyv3-quantity-bar" aria-hidden="true">
            <span style={{ width: `${resolveQuantityShare(quantity, maxQuantity)}%` }} />
          </span>
        </div>
      </td>
      <td className="is-numeric">{formatRoundedNumber(stack.attack ?? 0)}</td>
      <td className="is-numeric">{formatRoundedNumber(stack.defense ?? 0)}</td>
      <td className="is-numeric">{formatRoundedNumber(stack.health ?? 0)}</td>
      <td className="is-numeric">{formatRoundedNumber(resolveStackUnitPoints(stack))}</td>
      <td className="is-numeric"><strong>{formatRoundedNumber(resolveStackTotalPoints(stack))}</strong></td>
      <td className="is-numeric">{stack.purchaseYearLabel ?? resolvePurchaseYearLabel(stack.purchaseYear)}</td>
      <td className="is-numeric">{resolveConditionLabel(stack.conditionPercent)}</td>
      <td className="armyv3-row-open" aria-hidden="true">›</td>
    </tr>
  );
}

export default ArmyWeaponStackRow;
