import { MAX_MODERNIZATION_LEVEL } from '../../utils/armyWeaponStackPresentationUi';
import { resolveQuickReserveLabel } from '../../utils/armyQuickTransferUi';
import { resolveTransferBlockReason } from '../../utils/armyReadinessUi';

function ActionButton({ icon, title, description, disabledReason, tone = '', onClick }) {
  return (
    <button type="button" className={`army-drawer-action ${tone}`} disabled={Boolean(disabledReason)} onClick={onClick}>
      <span className="army-drawer-action-icon" aria-hidden="true">{icon}</span>
      <span className="army-drawer-action-text">
        <strong>{title}</strong>
        <small>{disabledReason || description}</small>
      </span>
    </button>
  );
}

// Akcije nad tipom naoruzanja kao velika dugmad sa opisom ili razlogom zabrane (REQ-SW-271, REQ-SW-484).
function ArmyWeaponActions({ stack, reserveGroupId = null, onTransfer, onSendToReserve, onArmyTransfer, onModernize, onRetire }) {
  const actionStack = stack.actionStack ?? stack;
  const level = Number(stack.modernizationLevel ?? 0);
  const transferBlock = resolveTransferBlockReason(stack);
  const reserve = resolveQuickReserveLabel(stack, reserveGroupId);
  return (
    <div className="army-drawer-actions">
      <ActionButton icon="⇄" title="Prebaci u drugu grupu" description="Premesti komade u drugu grupu ili jedinicu ove vojske"
        disabledReason={transferBlock} onClick={() => onTransfer(actionStack)} />
      <ActionButton icon="R" title="Posalji u Rezervu" description={reserve.description}
        disabledReason={reserve.disabledReason} onClick={() => onSendToReserve(stack)} />
      <ActionButton icon="➜" title="Prebaci u drugu vojsku" description="Premesti komade u grupu druge vojske"
        disabledReason={transferBlock} onClick={() => onArmyTransfer(actionStack)} />
      <ActionButton icon="⬆" title={`Modernizuj (${level}/${MAX_MODERNIZATION_LEVEL})`} description="Poboljsaj karakteristike za sledeci nivo modernizacije"
        disabledReason={level >= MAX_MODERNIZATION_LEVEL ? 'Dostignut je najvisi nivo modernizacije.' : ''} tone="is-primary" onClick={() => onModernize(actionStack)} />
      <ActionButton icon="✕" title="Povuci / prodaj" description="Povuci iz upotrebe ili prodaj trecoj strani ili drugoj drzavi"
        tone="is-danger" onClick={() => onRetire(actionStack)} />
    </div>
  );
}

export default ArmyWeaponActions;
