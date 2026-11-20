import { useState } from 'react';
import { transferStateBudgetPot } from '../../api/simulationStateFinanceApi';
import { formatEur } from '../../utils/cityEconomyUi';
import { resolvePotMeta } from '../../utils/stateBudgetPotsUi';
import DashCard from './DashCard';

const QUICK_SHARES = [0.25, 0.5, 1];

function PotSelect({ label, value, categories, onChange }) {
  const selected = categories.find((entry) => entry.key === value);
  return (
    <label className="budget-transfer-pot" style={{ '--pot-color': resolvePotMeta(value).color }}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {categories.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
      </select>
      <small>Stanje: {formatEur(selected?.balance ?? 0)}</small>
    </label>
  );
}

// Rucni prenos sredstava izmedju budzeta iste drzave (ukupan budzet ostaje isti).
function StateBudgetTransferForm({ simulationId, stateId, categories, onChanged }) {
  const [from, setFrom] = useState('industry');
  const [to, setTo] = useState('military');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const available = Math.max(0, categories.find((entry) => entry.key === from)?.balance ?? 0);
  const value = Number(amount);
  const tooMuch = value > available + 0.005;
  const canSubmit = from !== to && Number.isFinite(value) && value > 0 && !tooMuch && !busy;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await transferStateBudgetPot(simulationId, stateId, { from, to, amount: value });
      setMessage({ tone: 'success', text: `Prebaceno ${formatEur(value)}.` });
      setAmount('');
      onChanged();
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashCard title="Prenos izmedju budzeta" meta="ukupan budzet drzave se ne menja" className="budget-transfer-card">
      <form className="budget-transfer" onSubmit={submit}>
        <PotSelect label="Iz budzeta" value={from} categories={categories} onChange={setFrom} />
        <button type="button" className="budget-transfer-swap" aria-label="Zameni smer" onClick={() => { setFrom(to); setTo(from); }}>⇄</button>
        <PotSelect label="U budzet" value={to} categories={categories} onChange={setTo} />
        <label className="budget-transfer-amount">
          <span>Iznos (EUR)</span>
          <input type="number" min="0" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} />
          <div className="budget-transfer-quick">
            {QUICK_SHARES.map((share) => (
              <button key={share} type="button" onClick={() => setAmount(String(Math.round(available * share * 100) / 100))} disabled={available <= 0}>
                {share === 1 ? 'Sve' : `${share * 100}%`}
              </button>
            ))}
          </div>
        </label>
        <button type="submit" className="button" disabled={!canSubmit}>Prebaci</button>
      </form>
      {from === to ? <p className="form-message error">Izaberi dva razlicita budzeta.</p> : null}
      {tooMuch ? <p className="form-message error">U izvornom budzetu je dostupno najvise {formatEur(available)}.</p> : null}
      {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
    </DashCard>
  );
}

export default StateBudgetTransferForm;
