import { formatUnEntityOptionLabel, setResolutionType } from '../utils/simulationUnUi';

function UnResolutionBasics({ draft, memberStates, supersedableResolutions, onDraftChange }) {
  const isReplacement = draft.resolutionType === 'replacement';
  const isRepeal = draft.resolutionType === 'repeal';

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
          Vrsta rezolucije
          <select
            value={draft.resolutionType}
            onChange={(event) => onDraftChange(setResolutionType(draft, event.target.value))}
          >
            <option value="policy">Trajne mere</option>
            <option value="replacement">Izmena postojece rezolucije</option>
            <option value="repeal">Ukidanje rezolucije</option>
          </select>
        </label>

        {isReplacement || isRepeal ? (
          <label>
            {isReplacement ? 'Rezolucija koja se menja' : 'Rezolucija koja se ukida'}
            <select
              value={isReplacement ? draft.replacesResolutionId : draft.repealsResolutionId}
              onChange={(event) =>
                onDraftChange({
                  ...draft,
                  [isReplacement ? 'replacesResolutionId' : 'repealsResolutionId']: event.target.value
                })
              }
            >
              <option value="">Izaberi rezoluciju na snazi</option>
              {supersedableResolutions.map((resolution) => (
                <option key={resolution.id} value={resolution.id}>
                  #{resolution.resolutionNumber} · {resolution.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {!isRepeal ? (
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
        ) : null}

        {!isRepeal && draft.targetScope === 'state' ? (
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
