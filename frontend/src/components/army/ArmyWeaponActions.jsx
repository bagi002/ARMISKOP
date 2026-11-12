import { MAX_MODERNIZATION_LEVEL } from '../../utils/armyWeaponStackPresentationUi';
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

// Cetiri akcije nad tipom naoruzanja kao velika dugmad sa opisom ili razlogom zabrane (REQ-SW-271).
function ArmyWeaponActions({ stack, onTransfer, onArmyTransfer, onModernize, onRetire }) {
  const actionStack = stack.actionStack ?? stack;
  const level = Number(stack.modernizationLevel ?? 0);
  const transferBlock = resolveTransferBlockReason(stack);
  return (
    <div className="army-drawer-actions">
      <ActionButton icon="⇄" title="Prebaci u drugu grupu" description="Premesti komade u drugu grupu ili jedinicu ove vojske"
        disabledReason={transferBlock} onClick={() => onTransfer(actionStack)} />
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
