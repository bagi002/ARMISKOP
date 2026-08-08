import { formatUnEntityOptionLabel } from '../utils/simulationUnUi';

function UnResolutionBasics({ draft, memberStates, onDraftChange }) {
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
          Predlagac
          <select
            value={draft.proposerStateId}
            onChange={(event) => onDraftChange({ ...draft, proposerStateId: event.target.value })}
          >
            <option value="">Izaberi clanicu</option>
            {memberStates.map((memberState) => (
              <option key={memberState.stateId} value={memberState.stateId}>
                {formatUnEntityOptionLabel(memberState)}
              </option>
            ))}
          </select>
        </label>

        <label>
          Na koga se odnosi
          <select
            value={draft.targetScope}
            onChange={(event) => onDraftChange({ ...draft, targetScope: event.target.value, targetStateId: '' })}
          >
            <option value="global">Sve clanice UN</option>
            <option value="state">Jedna clanica</option>
          </select>
        </label>

        {draft.targetScope === 'state' ? (
          <label>
            Ciljna clanica
            <select
              value={draft.targetStateId}
              onChange={(event) => onDraftChange({ ...draft, targetStateId: event.target.value })}
            >
              <option value="">Izaberi clanicu</option>
              {memberStates.map((memberState) => (
                <option key={memberState.stateId} value={memberState.stateId}>
                  {formatUnEntityOptionLabel(memberState)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <label>
        Obrazlozenje
        <textarea
          className="un-textarea"
          rows={2}
          value={draft.description}
          onChange={(event) => onDraftChange({ ...draft, description: event.target.value })}
          placeholder="Zbog cega se rezolucija predlaze i sta se njome postize."
        />
      </label>
    </div>
  );
}

export default UnResolutionBasics;
