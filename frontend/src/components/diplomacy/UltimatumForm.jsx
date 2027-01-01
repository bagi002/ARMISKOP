import { useMemo, useState } from 'react';
import { ULTIMATUM_DEMANDS } from '../../utils/diplomacyUi';
import { GameButton } from '../ui';
import { offerDenial } from '../../utils/diplomacyLimitsUi';


// "Ultimatum" (REQ-SW-368): rok 1-2 poteza i zahtjev (granicne celije, grad, novac ili izlazak iz saveza).
function UltimatumForm({ initialTargetId, stateId, states, options, limits, busy, onSubmit, onCancel }) {
  const targets = states.filter((state) => state.id !== stateId);
  const [toStateId, setToStateId] = useState(targets.find((state) => state.id === initialTargetId)?.id ?? targets[0]?.id ?? '');
  const [deadlineTurns, setDeadlineTurns] = useState(1);
  const [demand, setDemand] = useState('money');
  const [cellCount, setCellCount] = useState(3);
  const [amount, setAmount] = useState(1000000);
  const [cityId, setCityId] = useState('');
  const [allyStateId, setAllyStateId] = useState('');
  const [text, setText] = useState('');
  const target = Number(toStateId);

  const cities = useMemo(() => (options?.cities ?? []).filter((city) => [city.stateId, city.confederationId].includes(target)), [options, target]);
  const allies = useMemo(() => (options?.alliances ?? [])
    .filter((pair) => pair.includes(target))
    .map((pair) => (pair[0] === target ? pair[1] : pair[0])), [options, target]);
  const isNeighbor = (options?.neighborStateIds ?? []).includes(target);
  const denial = offerDenial(limits, target, 'ultimatum');
  const nameOf = (id) => states.find((state) => state.id === id)?.name ?? id;

  const submit = (event) => {
    event.preventDefault();
    const terms = { deadlineTurns: Number(deadlineTurns), demand, text };
    if (demand === 'cells') terms.cellCount = Number(cellCount);
    if (demand === 'money') terms.amount = Number(amount);
    if (demand === 'city') terms.cityId = Number(cityId || cities[0]?.id);
    if (demand === 'leave_alliance') terms.allyStateId = Number(allyStateId || allies[0]);
    onSubmit({ kind: 'ultimatum', fromStateId: stateId, toStateId: target, terms });
  };

  return (
    <form className="diplomacy-form" onSubmit={submit}>
      <label>
        Država kojoj se šalje
        <select value={toStateId} onChange={(event) => {
          setToStateId(event.target.value);
          setCityId('');
          setAllyStateId('');
        }}>
          {targets.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
        </select>
      </label>
      <label>
        Rok
        <select value={deadlineTurns} onChange={(event) => setDeadlineTurns(event.target.value)}>
          <option value={1}>1 potez</option>
          <option value={2}>2 poteza</option>
        </select>
      </label>
      <label>
        Zahtjev
        <select value={demand} onChange={(event) => setDemand(event.target.value)}>
          {Object.entries(ULTIMATUM_DEMANDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {demand === 'cells' ? (
        <label>
          Broj graničnih ćelija (1-40)
          <input type="number" min={1} max={40} value={cellCount} onChange={(event) => setCellCount(event.target.value)} />
          {!isNeighbor ? <span className="form-message error">Države nemaju zajedničku granicu.</span> : null}
        </label>
      ) : null}
      {demand === 'money' ? (
        <label>
          Iznos (EUR)
          <input type="number" min={1} step={1000} value={amount} onChange={(event) => setAmount(event.target.value)} />
        </label>
      ) : null}
      {demand === 'city' ? (
        <label>
          Grad (bez glavnog)
          <select value={cityId} onChange={(event) => setCityId(event.target.value)}>
            {cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
          </select>
          {cities.length === 0 ? <span className="ui-muted">Država nema grad koji se može tražiti.</span> : null}
        </label>
      ) : null}
      {demand === 'leave_alliance' ? (
        <label>
          Izlazak iz saveza sa
          <select value={allyStateId} onChange={(event) => setAllyStateId(event.target.value)}>
            {allies.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
          </select>
          {allies.length === 0 ? <span className="ui-muted">Država nema aktivan savez.</span> : null}
        </label>
      ) : null}
      <label>
        Tekst ultimatuma
        <textarea rows={2} maxLength={400} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {denial ? <p className="form-message error" role="alert">{denial}</p> : null}
      <p className="ui-muted">Prihvatanje izvršava zahtjev (odnos -10); odbijanje ili istek roka daje -25 i povod za rat.</p>
      <div className="diplomacy-form-actions">
        <GameButton variant="danger" type="submit" disabled={busy || !toStateId || Boolean(denial)}>Pošalji ultimatum</GameButton>
        <GameButton onClick={onCancel}>Odustani</GameButton>
      </div>
    </form>
  );
}

export default UltimatumForm;
