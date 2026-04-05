import { categoryOptions, formatUnEntityOptionLabel, unConditionOptions } from '../utils/simulationUnUi';

function RestrictionEditor({ title, draft, onChange }) {
  return (
    <fieldset className="un-restriction-editor">
      <legend>{title}</legend>

      <label className="un-checkbox-row">
        <input
          type="checkbox"
          checked={Boolean(draft.marketPurchaseBan)}
          onChange={(event) => onChange({ ...draft, marketPurchaseBan: event.target.checked })}
        />
        <span>Zabrani kupovinu naoruzanja sa marketa</span>
      </label>

      <label>
        Zabranjene kategorije
        <select
          multiple
          value={draft.blockedCategories ?? []}
          onChange={(event) =>
            onChange({
              ...draft,
              blockedCategories: [...event.target.selectedOptions].map((option) => option.value)
            })
          }
        >
          {categoryOptions.map((categoryOption) => (
            <option key={categoryOption.value} value={categoryOption.value}>
              {categoryOption.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        UN procenat budzeta (%)
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          value={draft.unTaxPercent ?? ''}
          onChange={(event) => onChange({ ...draft, unTaxPercent: event.target.value })}
          placeholder="npr. 7.5"
        />
      </label>
    </fieldset>
  );
}

function UnResolutionForm({ draft, memberStates, isSubmitting, errorMessage, onDraftChange, onSubmit }) {
  const resolveEntityLabel = (stateOption) => formatUnEntityOptionLabel(stateOption) || stateOption.stateName;

  return (
    <section className="panel-card un-resolution-form-card">
      <div className="un-panel-header">
        <h2>Nova UN rezolucija</h2>
        <p className="muted-text">Rezolucije dobijaju broj od 1000 navise i usvajaju se sa 50% + 1 glas.</p>
      </div>

      {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

      <div className="un-resolution-form-grid">
        <label>
          Naziv rezolucije
          <input
            type="text"
            value={draft.title}
            onChange={(event) => onDraftChange({ ...draft, title: event.target.value })}
            placeholder="Rezolucija o kontroli naoruzanja"
          />
        </label>
        <label>
          Predlagac
          <select
            value={draft.proposerStateId}
            onChange={(event) => onDraftChange({ ...draft, proposerStateId: event.target.value })}
          >
            <option value="">Izaberi clanicu</option>
            {memberStates.map((stateOption) => (
              <option key={stateOption.stateId} value={stateOption.stateId}>
                {resolveEntityLabel(stateOption)}
              </option>
            ))}
          </select>
        </label>
        <label className="un-resolution-description">
          Opis rezolucije
          <textarea
            value={draft.description}
            onChange={(event) => onDraftChange({ ...draft, description: event.target.value })}
            rows={4}
          />
        </label>
        <label>
          Opseg rezolucije
          <select
            value={draft.targetScope}
            onChange={(event) => onDraftChange({ ...draft, targetScope: event.target.value, targetStateId: '' })}
          >
            <option value="global">Globalno (sve clanice)</option>
            <option value="state">Specificna clanica</option>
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
              {memberStates.map((stateOption) => (
                <option key={stateOption.stateId} value={stateOption.stateId}>
                  {resolveEntityLabel(stateOption)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <RestrictionEditor
        title="Osnovna ogranicenja (uvek vaze)"
        draft={draft.baseRestrictions}
        onChange={(value) => onDraftChange({ ...draft, baseRestrictions: value })}
      />

      <fieldset className="un-restriction-editor">
        <legend>Uslov za dodatna ogranicenja</legend>
        <label>
          Tip uslova
          <select
            value={draft.condition.type}
            onChange={(event) => onDraftChange({ ...draft, condition: { ...draft.condition, type: event.target.value } })}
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
              onChange={(event) => onDraftChange({ ...draft, condition: { ...draft.condition, category: event.target.value } })}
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
              onChange={(event) => onDraftChange({ ...draft, condition: { ...draft.condition, threshold: event.target.value } })}
            />
          </label>
        ) : null}
      </fieldset>

      {draft.condition.type ? (
        <RestrictionEditor
          title="Dodatna ogranicenja (ako je uslov ispunjen)"
          draft={draft.conditionalRestrictions}
          onChange={(value) => onDraftChange({ ...draft, conditionalRestrictions: value })}
        />
      ) : null}

      <div className="form-actions">
        <button type="button" className="button primary" disabled={isSubmitting} onClick={onSubmit}>
          Predlozi rezoluciju
        </button>
      </div>
    </section>
  );
}

export default UnResolutionForm;
