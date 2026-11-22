import { buildWeaponActions } from '../../utils/armyWeaponActionUi';

function ArmyWeaponActions({ stack, reserveGroupId = null, isSaving = false, ...callbacks }) {
  return <div className="army-drawer-actions">
    {buildWeaponActions(stack, callbacks, isSaving, reserveGroupId).map((action) =>
      <button key={action.key} type="button" className={`army-drawer-action ${action.tone ?? ''}`}
        disabled={Boolean(action.disabledReason)} onClick={action.onClick}>
        <span className="army-drawer-action-icon" aria-hidden="true">{action.icon}</span>
        <span className="army-drawer-action-text"><strong>{action.label}</strong><small>{action.disabledReason || action.description}</small></span>
      </button>)}
  </div>;
}

export default ArmyWeaponActions;
