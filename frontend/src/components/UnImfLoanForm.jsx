import { useMultiplayer } from '../context/MultiplayerContext';

// Predlog MMF kredita: bilo koja drzava predlaze kredit bilo kojoj drzavi; odobrava ga rezolucija (REQ-SW-257).
function UnImfLoanForm({ draft, states, isBusy, onDraftChange, onSubmit }) {
  const updateDraft = (patch) => onDraftChange({ ...draft, ...patch });
  const { ownsState } = useMultiplayer();

  return (
    <div className="un-inline-form">
      <label>
        Predlaze
        <select value={draft.proposerStateId} onChange={(event) => updateDraft({ proposerStateId: event.target.value })}>
          <option value="">Izaberi drzavu</option>
          {states.filter((state) => ownsState(state.id)).map((state) => (
            <option key={state.id} value={state.id}>{state.name}</option>
          ))}
        </select>
      </label>

      <label>
        Korisnik kredita
        <select value={draft.toStateId} onChange={(event) => updateDraft({ toStateId: event.target.value })}>
          <option value="">Izaberi drzavu</option>
          {states.map((state) => (
            <option key={state.id} value={state.id}>{state.name}</option>
          ))}
        </select>
      </label>

      <label>
        Glavnica
        <input type="number" min="0" step="1" value={draft.principalAmount} placeholder="50000"
          onChange={(event) => updateDraft({ principalAmount: event.target.value })} />
      </label>

      <label>
        Kamata (%)
        <input type="number" min="0" step="0.1" value={draft.interestPercent}
          onChange={(event) => updateDraft({ interestPercent: event.target.value })} />
      </label>

      <label>
        Broj rata
        <input type="number" min="1" step="1" value={draft.installmentCount}
          onChange={(event) => updateDraft({ installmentCount: event.target.value })} />
      </label>

      <button
        type="button"
        className="button primary"
        disabled={isBusy || !draft.proposerStateId || !draft.toStateId || !draft.principalAmount}
        onClick={onSubmit}
      >
        Sacuvaj predlog
      </button>
    </div>
  );
}

export default UnImfLoanForm;
