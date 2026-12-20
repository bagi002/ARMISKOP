import { useState } from 'react';
import { formatEur } from '../../../utils/cityEconomyUi';
import { GameButton } from '../../ui';


const UNASSIGNED = '';

function sourceBalance(view, armyId) {
  if (armyId === UNASSIGNED) return view.unassigned.balance;
  return view.armies.find((army) => String(army.armyId) === armyId)?.balance ?? 0;
}

function SourceSelect({ label, value, view, onChange }) {
  return (
    <label className="budget-transfer-pot">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value={UNASSIGNED}>Neraspoređeno (ministarstvo odbrane)</option>
        {view.armies.map((army) => <option key={army.armyId} value={String(army.armyId)}>{army.name}</option>)}
      </select>
      <small>Stanje: {formatEur(sourceBalance(view, value))}</small>
    </label>
  );
}

// Prenos izmedju nerasporedjenog dijela i budzeta vojski (REQ-SW-386); kasa Vojska se ne mijenja.
// Odbrana (REQ-SW-1325) bira cilj po izabranom redu i zatvara dijalog kroz `onDone`.
function ArmyBudgetTransferForm({ view, onTransfer, initialFrom = UNASSIGNED, initialTo, onDone }) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo ?? (view.armies[0] ? String(view.armies[0].armyId) : UNASSIGNED));
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const available = Math.max(0, sourceBalance(view, from));
  const value = Number(amount);
  const tooMuch = value > available + 0.005;
  const canSubmit = from !== to && Number.isFinite(value) && value > 0 && !tooMuch && !busy;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await onTransfer({ fromArmyId: from === UNASSIGNED ? null : Number(from), toArmyId: to === UNASSIGNED ? null : Number(to), amount: value });
      setMessage({ tone: 'success', text: `Prebačeno ${formatEur(value)}.` });
      setAmount('');
      onDone?.(value);
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="budget-transfer army-budget-transfer" onSubmit={submit}>
      <SourceSelect label="Iz" value={from} view={view} onChange={setFrom} />
      <button type="button" className="budget-transfer-swap" aria-label="Zamijeni smjer" onClick={() => { setFrom(to); setTo(from); }}>⇄</button>
      <SourceSelect label="U" value={to} view={view} onChange={setTo} />
      <label className="budget-transfer-amount">
        <span>Iznos (EUR)</span>
        <input type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
        <div className="budget-transfer-quick">
          <button type="button" onClick={() => setAmount(String(Math.round(available * 100) / 100))} disabled={available <= 0}>Sve</button>
        </div>
      </label>
      <GameButton type="submit" disabled={!canSubmit}>Prebaci</GameButton>
      {from === to ? <p className="form-message error">Izaberi različit izvor i cilj.</p> : null}
      {tooMuch ? <p className="form-message error">U izvoru je dostupno najviše {formatEur(available)}.</p> : null}
      {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
    </form>
  );
}

export default ArmyBudgetTransferForm;
