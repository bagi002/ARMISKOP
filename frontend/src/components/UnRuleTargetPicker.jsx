import { formatUnEntityOptionLabel } from '../utils/simulationUnUi';

// Na koga se pravilo odnosi (REQ-SW-204): sve clanice ili izabrane clanice.
function UnRuleTargetPicker({ target, memberStates, onChange }) {
  const toggleState = (stateId) => {
    const key = String(stateId);
    const stateIds = target.stateIds.includes(key) ? target.stateIds.filter((id) => id !== key) : [...target.stateIds, key];
    onChange({ stateIds });
  };

  return (
    <div className="un-rule-target">
      <div className="un-segmented" role="radiogroup" aria-label="Na koga se pravilo odnosi">
        {[
          { value: 'global', label: 'Sve clanice' },
          { value: 'states', label: 'Izabrane clanice' }
        ].map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={target.scope === option.value}
            className={`un-segment${target.scope === option.value ? ' is-active' : ''}`}
            onClick={() => onChange({ scope: option.value })}
          >
            {option.label}
          </button>
        ))}
      </div>
      {target.scope === 'states' ? (
        <div className="un-state-chips">
          {memberStates.map((memberState) => {
            const isSelected = target.stateIds.includes(String(memberState.stateId));
            return (
              <button
                key={memberState.stateId}
                type="button"
                aria-pressed={isSelected}
                className={`un-state-chip${isSelected ? ' is-selected' : ''}`}
                onClick={() => toggleState(memberState.stateId)}
              >
                {formatUnEntityOptionLabel(memberState)}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default UnRuleTargetPicker;
