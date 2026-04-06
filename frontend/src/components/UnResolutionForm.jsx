import {
  categoryOptions,
  formatUnConditionSummary,
  formatUnEntityOptionLabel,
  formatUnRestrictionSummary,
  unConditionOptions
} from '../utils/simulationUnUi';
import UnRestrictionEditor from './UnRestrictionEditor';

function UnResolutionForm({ draft, memberStates, requiredMajorityVotes, isSubmitting, errorMessage, onDraftChange, onSubmit }) {
  const resolveEntityLabel = (stateOption) => formatUnEntityOptionLabel(stateOption) || stateOption.stateName;

  return (
    <section className="unv2-board-panel">
      <header className="unv2-section-head">
        <h3>Kreiranje rezolucije</h3>
        <p className="muted-text">Rezolucija je spremna za usvajanje kada dostigne najmanje {requiredMajorityVotes} glasova ZA.</p>
      </header>

      {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

      <div className="unv2-form-grid">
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
          <select value={draft.proposerStateId} onChange={(event) => onDraftChange({ ...draft, proposerStateId: event.target.value })}>
            <option value="">Izaberi clanicu</option>
            {memberStates.map((stateOption) => (
              <option key={stateOption.stateId} value={stateOption.stateId}>
                {resolveEntityLabel(stateOption)}
              </option>
            ))}
          </select>
        </label>

        <label>
          Opseg
          <select value={draft.targetScope} onChange={(event) => onDraftChange({ ...draft, targetScope: event.target.value, targetStateId: '' })}>
            <option value="global">Globalno</option>
            <option value="state">Specificna clanica</option>
          </select>
        </label>

        {draft.targetScope === 'state' ? (
          <label>
            Ciljna clanica
            <select value={draft.targetStateId} onChange={(event) => onDraftChange({ ...draft, targetStateId: event.target.value })}>
              <option value="">Izaberi clanicu</option>
              {memberStates.map((stateOption) => (
                <option key={stateOption.stateId} value={stateOption.stateId}>
                  {resolveEntityLabel(stateOption)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <label>
        Opis rezolucije
        <textarea
          className="unv2-description"
          value={draft.description}
          onChange={(event) => onDraftChange({ ...draft, description: event.target.value })}
          rows={3}
        />
      </label>

      <UnRestrictionEditor
        title="Osnovna ogranicenja"
        draft={draft.baseRestrictions}
        onChange={(value) => onDraftChange({ ...draft, baseRestrictions: value })}
      />

      <fieldset className="unv2-rule-box">
        <legend>Aktivacioni uslov</legend>

        <div className="unv2-form-grid">
          <label>
            Tip uslova
            <select
              value={draft.condition.type}
              onChange={(event) =>
                onDraftChange({
                  ...draft,
                  condition: {
                    type: event.target.value,
                    category: '',
                    threshold: ''
                  }
                })
              }
            >
              <option value="">Bez uslova</option>
              {unConditionOptions.map((conditionOption) => (
                <option key={conditionOption.value} value={conditionOption.value}>
                  {conditionOption.label}
                </option>
              ))}
            </select>
          </label>

          {draft.condition.type === 'category_quantity_max' ? (
            <label>
              Kategorija uslova
              <select
                value={draft.condition.category}
                onChange={(event) =>
                  onDraftChange({
                    ...draft,
                    condition: { ...draft.condition, category: event.target.value }
                  })
                }
              >
                <option value="">Izaberi kategoriju</option>
                {categoryOptions.map((categoryOption) => (
                  <option key={categoryOption.value} value={categoryOption.value}>
                    {categoryOption.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {draft.condition.type ? (
            <label>
              Prag uslova
              <input
                type="number"
                min="0"
                step="1"
                value={draft.condition.threshold}
                onChange={(event) =>
                  onDraftChange({
                    ...draft,
                    condition: { ...draft.condition, threshold: event.target.value }
                  })
                }
              />
            </label>
          ) : null}
        </div>
      </fieldset>

      {draft.condition.type ? (
        <UnRestrictionEditor
          title="Dodatna ogranicenja (aktivna kada je uslov ispunjen)"
          draft={draft.conditionalRestrictions}
          onChange={(value) => onDraftChange({ ...draft, conditionalRestrictions: value })}
        />
      ) : null}

      <section className="unv2-preview">
        <h4>Preview pravila</h4>
        <p className="muted-text">Osnovno: {formatUnRestrictionSummary(draft.baseRestrictions)}</p>
        <p className="muted-text">Uslov: {formatUnConditionSummary(draft.condition)}</p>
        <p className="muted-text">Dodatno: {formatUnRestrictionSummary(draft.conditionalRestrictions)}</p>
      </section>

      <div className="form-actions">
        <button type="button" className="button primary" disabled={isSubmitting} onClick={onSubmit}>
          Predlozi rezoluciju
        </button>
      </div>
    </section>
  );
}

export default UnResolutionForm;
