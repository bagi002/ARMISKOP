import { useState } from 'react';
import { PASSAGE_DIRECTIONS, TREATY_KINDS } from '../../utils/diplomacyUi';
import { firstAllowedKind, offerDenial } from '../../utils/diplomacyLimitsUi';
import { GameButton } from '../ui';


const KIND_KEYS = Object.keys(TREATY_KINDS);

// "Ponudi sporazum" (REQ-SW-364): vrsta, druga drzava, trajanje i smjer prava prolaza.
// limits (REQ-SW-910): zabranjene vrste su onemogucene, a razlog se prikazuje ispod izbora.
function TreatyOfferForm({ initialTargetId, stateId, states, limits, busy, onSubmit, onCancel }) {
  const targets = states.filter((state) => state.id !== stateId);
  const [toStateId, setToStateId] = useState(targets.find((state) => state.id === initialTargetId)?.id ?? targets[0]?.id ?? '');
  const [kind, setKind] = useState(() => firstAllowedKind(limits, toStateId, ['non_aggression', ...KIND_KEYS]));
  const [durationTurns, setDurationTurns] = useState(TREATY_KINDS[kind].minTurns);
  const [direction, setDirection] = useState('mutual');
  const definition = TREATY_KINDS[kind];
  const denial = offerDenial(limits, toStateId, kind);

  const changeKind = (nextKind) => {
    setKind(nextKind);
    if (TREATY_KINDS[nextKind].minTurns !== null) setDurationTurns(TREATY_KINDS[nextKind].minTurns);
  };

  const submit = (event) => {
    event.preventDefault();
    const terms = {};
    if (definition.minTurns !== null) terms.durationTurns = Number(durationTurns);
    if (kind === 'passage') terms.direction = direction;
    onSubmit({ kind, fromStateId: stateId, toStateId: Number(toStateId), terms });
  };

  return (
    <form className="diplomacy-form" onSubmit={submit}>
      <label>
        Vrsta sporazuma
        <select value={kind} onChange={(event) => changeKind(event.target.value)}>
          {Object.entries(TREATY_KINDS).map(([key, item]) => {
            const blocked = Boolean(offerDenial(limits, toStateId, key));
            return <option key={key} value={key} disabled={blocked}>{item.label}{blocked ? ' (nije dozvoljeno)' : ''}</option>;
          })}
        </select>
      </label>
      <label>
        Druga drzava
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
      <p className="ui-muted">Ponuda vazi 2 poteza; odgovor daje GM na stranici Diplomatija ili u kartici Odnosi.</p>
      <div className="diplomacy-form-actions">
        <GameButton type="submit" disabled={busy || !toStateId || Boolean(denial)}>Posalji ponudu</GameButton>
        <GameButton onClick={onCancel}>Odustani</GameButton>
      </div>
    </form>
  );
}

export default TreatyOfferForm;
