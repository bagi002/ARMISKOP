import { formatUnEntityOptionLabel } from '../utils/simulationUnUi';

function resolveResolutionPlaceholder(draft, availableResolutions) {
  if (!draft.toStateId) {
    return 'Prvo izaberi clanicu';
  }

  return availableResolutions.length > 0 ? 'Izaberi rezoluciju' : 'Nema dostupnih rezolucija';
}

function UnImfLoanForm({ draft, memberStates, availableResolutions, isBusy, onDraftChange, onSubmit }) {
  const updateDraft = (patch) => onDraftChange({ ...draft, ...patch });

  return (
    <div className="un-inline-form">
      <label>
        Clanica u krizi
        <select
          value={draft.toStateId}
          onChange={(event) => onDraftChange({ ...draft, toStateId: event.target.value, resolutionId: '' })}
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
        Rezolucija odobrenja
        <select value={draft.resolutionId} onChange={(event) => updateDraft({ resolutionId: event.target.value })}>
          <option value="">{resolveResolutionPlaceholder(draft, availableResolutions)}</option>
          {availableResolutions.map((resolution) => (
            <option key={resolution.id} value={resolution.id}>
              #{resolution.resolutionNumber} · {resolution.title}
            </option>
          ))}
        </select>
      </label>

      <label>
        Glavnica
        <input
          type="number"
          min="0"
          step="1"
          value={draft.principalAmount}
          onChange={(event) => updateDraft({ principalAmount: event.target.value })}
          placeholder="50000"
        />
      </label>

      <label>
        Kamata (%)
        <input
          type="number"
          min="0"
          step="0.1"
          value={draft.interestPercent}
          onChange={(event) => updateDraft({ interestPercent: event.target.value })}
        />
      </label>

      <label>
        Broj rata
        <input
          type="number"
          min="1"
          step="1"
          value={draft.installmentCount}
          onChange={(event) => updateDraft({ installmentCount: event.target.value })}
        />
      </label>

      <button
        type="button"
        className="button primary"
        disabled={isBusy || !draft.toStateId || !draft.resolutionId || !draft.principalAmount}
        onClick={onSubmit}
      >
        Odobri kredit
      </button>
    </div>
  );
}

export default UnImfLoanForm;
