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

function resolveQuantityShare(quantity, maxQuantity) {
  if (maxQuantity <= 0) {
    return 0;
  }

  return Math.max(4, Math.round((quantity / maxQuantity) * 100));
}

function ArmyWeaponStackRow({ stack, groupNameById, maxQuantity, onTransfer, onArmyTransfer, onModernize, onRetire }) {
  const actionStack = stack.actionStack ?? stack;
  const isActionable = Boolean(actionStack);
  const modernizationLevel = Number(stack.modernizationLevel ?? 0);
  const isModernizeDisabled = !isActionable || modernizationLevel >= MAX_MODERNIZATION_LEVEL;
  const quantity = Number(stack.quantity ?? 0);

  return (
    <tr className="armyv3-stack-row">
      <td>
        <div className="armyv3-stack-name">
          <strong>{stack.name}</strong>
          <span className="armyv3-mod-pips" title={`Modernizacija: ${modernizationLevel}/${MAX_MODERNIZATION_LEVEL}`}>
            {resolveModernizationPips(modernizationLevel).map((isFilled, pipIndex) => (
              <span key={`${stack.id}-pip-${pipIndex}`} className={isFilled ? 'is-filled' : ''} aria-hidden="true" />
            ))}
            <span className="armyv3-mod-label">
              MOD {modernizationLevel}/{MAX_MODERNIZATION_LEVEL}
            </span>
          </span>
        </div>
        {stack.isHoldingAggregated ? (
          <p className="muted-text armyv3-stack-note">
            {Number(stack.sourceGroupCount ?? 0) > 1
              ? 'Objedinjeno iz vise jedinica; akcije se primenjuju na sve izvore.'
              : 'Objedinjeno iz vise identicnih stackova; akcije se primenjuju na sve izvore.'}
          </p>
        ) : null}
      </td>
      <td>{resolveStackLocationLabel(stack, groupNameById)}</td>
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
      <td className="is-numeric">
        <strong>{formatRoundedNumber(resolveStackTotalPoints(stack))}</strong>
      </td>
      <td className="is-numeric">{stack.purchaseYearLabel ?? resolvePurchaseYearLabel(stack.purchaseYear)}</td>
      <td className="is-numeric" title="Procenat baznih performansi posle istrosenosti">
        {resolveConditionLabel(stack.conditionPercent)}
      </td>
      <td>
        {isActionable ? (
          <div className="army-table-actions armyv3-row-actions">
            <button type="button" className="button ghost" title="Prebaci u drugu grupu" onClick={() => onTransfer(actionStack)}>
              Prebaci
            </button>
            <button
              type="button"
              className="button ghost"
              title="Prebaci u grupu druge vojske"
              onClick={() => onArmyTransfer(actionStack)}
            >
              U drugu vojsku
            </button>
            <button
              type="button"
              className="button primary"
              disabled={isModernizeDisabled}
              title={isModernizeDisabled ? 'Maksimalni nivo modernizacije je dostignut.' : 'Modernizuj naoruzanje'}
              onClick={() => onModernize(actionStack)}
            >
              Modernizuj
            </button>
            <button
              type="button"
              className="button secondary"
              title="Povuci iz upotrebe ili prodaj trecoj strani / drugoj drzavi"
              onClick={() => onRetire(actionStack)}
            >
              Povuci / prodaj
            </button>
          </div>
        ) : null}
      </td>
    </tr>
  );
}

export default ArmyWeaponStackRow;
