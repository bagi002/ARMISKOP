import { formatUnEntityOptionLabel } from '../utils/simulationUnUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { setResolutionKind, toggleSupersededResolution, unResolutionKindOptions } from '../utils/simulationUnResolutionDraftUi';
import { listResolutionTags, resolveResolutionTypeLabel } from '../utils/unResolutionArchiveUi';

// Osnovni podaci i vrsta rezolucije: nova, izmena ili ukidanje jedne ili vise rezolucija (REQ-SW-203).
function UnResolutionBasics({ draft, memberStates, supersedableResolutions, onDraftChange }) {
  const { ownsState } = useMultiplayer();
  return (
    <div className="un-composer-basics">
      <div className="un-form-grid">
        <label>
          Naziv rezolucije
          <input
            type="text"
            value={draft.title}
            onChange={(event) => onDraftChange({ ...draft, title: event.target.value })}
            placeholder="Rezolucija o stabilnosti regiona"
          />
        </label>

        <label>
          Predlagač
          <select value={draft.proposerStateId} onChange={(event) => onDraftChange({ ...draft, proposerStateId: event.target.value })}>
            <option value="">Izaberi članicu</option>
            {memberStates.filter((memberState) => ownsState(memberState.stateId)).map((memberState) => (
              <option key={memberState.stateId} value={memberState.stateId}>
                {formatUnEntityOptionLabel(memberState)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="un-kind-options" role="radiogroup" aria-label="Vrsta rezolucije">
        {unResolutionKindOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={draft.resolutionKind === option.value}
            className={`un-kind-option${draft.resolutionKind === option.value ? ' is-active' : ''}`}
            onClick={() => onDraftChange(setResolutionKind(draft, option.value))}
          >
            <strong>{option.label}</strong>
            <small>{option.hint}</small>
          </button>
        ))}
      </div>

      {draft.resolutionKind !== 'new' ? (
        <div className="un-supersede-list">
          <span className="un-field-label">
            {draft.resolutionKind === 'repeal' ? 'Rezolucije koje se ukidaju' : 'Rezolucije koje se mijenjaju'}
          </span>
          {supersedableResolutions.length === 0 ? <p className="ui-muted">Nema rezolucija na snazi koje se mogu mijenjati.</p> : null}
          {supersedableResolutions.map((resolution) => {
            const isSelected = draft.supersedesResolutionIds.includes(String(resolution.id));
            return (
              <button
                key={resolution.id}
                type="button"
                aria-pressed={isSelected}
                className={`un-supersede-item${isSelected ? ' is-selected' : ''}`}
                onClick={() => onDraftChange(toggleSupersededResolution(draft, resolution.id))}
              >
                <strong>#{resolution.resolutionNumber} · {resolution.title}</strong>
                <small>{listResolutionTags(resolution).slice(1).map(resolveResolutionTypeLabel).join(' · ')}</small>
              </button>
            );
          })}
        </div>
      ) : null}

      <label>
        Obrazloženje
        <textarea
          className="un-textarea"
          rows={2}
          value={draft.description}
          onChange={(event) => onDraftChange({ ...draft, description: event.target.value })}
          placeholder="Zbog čega se rezolucija predlaže i šta se njome postiže."
        />
      </label>
    </div>
  );
}

export default UnResolutionBasics;
