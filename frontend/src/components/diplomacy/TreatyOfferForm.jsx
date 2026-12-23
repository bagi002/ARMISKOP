import useTreatyOfferDraft from '../../hooks/useTreatyOfferDraft';
import { PASSAGE_DIRECTIONS } from '../../utils/diplomacyUi';
import { GameButton } from '../ui';

// "Ponudi sporazum" (REQ-SW-364): vrsta, druga drzava, trajanje i smjer prava prolaza.
// limits (REQ-SW-910): zabranjene vrste su onemogucene, a razlog se prikazuje ispod izbora.
function TreatyOfferForm({ initialTargetId, initialKind, stateId, states, limits, busy, onSubmit, onCancel }) {
  const draft = useTreatyOfferDraft({ initialTargetId, initialKind, stateId, states, limits, onSubmit });
  const { targets, toStateId, setToStateId, kind, changeKind, durationTurns, setDurationTurns, direction, setDirection, definition, denial } = draft;
  const submit = (event) => {
    event.preventDefault();
    draft.submit();
  };

  return (
    <form className="diplomacy-form" onSubmit={submit}>
      <label>
        Vrsta sporazuma
        <select value={kind} onChange={(event) => changeKind(event.target.value)}>
          {draft.kinds.map((item) => <option key={item.key} value={item.key} disabled={item.blocked}>{item.label}</option>)}
        </select>
      </label>
      <label>
        Druga država
        <select value={toStateId} onChange={(event) => setToStateId(event.target.value)}>
          {targets.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
        </select>
      </label>
      {definition.minTurns !== null ? (
        <label>
          Trajanje (poteza, {definition.minTurns}-{definition.maxTurns})
          <input type="number" min={definition.minTurns} max={definition.maxTurns} value={durationTurns}
            onChange={(event) => setDurationTurns(event.target.value)} />
        </label>
      ) : <p className="ui-muted">Savez nema rok; raskida se najavom 2 poteza unaprijed.</p>}
      {kind === 'passage' ? (
        <label>
          Prolaz vojske
          <select value={direction} onChange={(event) => setDirection(event.target.value)}>
            {Object.entries(PASSAGE_DIRECTIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      ) : null}
      {limits?.summary ? <p className="ui-muted">{limits.summary}</p> : null}
      {denial ? <p className="form-message error" role="alert">{denial}</p> : null}
      <p className="ui-muted">Ponuda važi 2 poteza; odgovor daje GM na stranici Diplomatija ili u kartici Odnosi.</p>
      <div className="diplomacy-form-actions">
        <GameButton type="submit" disabled={busy || !toStateId || Boolean(denial)}>Pošalji ponudu</GameButton>
        <GameButton onClick={onCancel}>Odustani</GameButton>
      </div>
    </form>
  );
}

export default TreatyOfferForm;
