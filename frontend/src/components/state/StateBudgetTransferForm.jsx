import { useRef, useState } from 'react';
import { transferStateBudgetPot } from '../../api/simulationStateFinanceApi';
import { formatEur } from '../../utils/cityEconomyUi';
import { describePotTransfer, formatTransferAmount } from '../../utils/stateBudgetDeskUi';
import { resolvePotMeta } from '../../utils/stateBudgetPotsUi';
import { GameButton } from '../ui';


const QUICK_SHARES = [0.25, 0.5, 1];

function PotSelect({ label, value, categories, disabled, onChange }) {
  const selected = categories.find((entry) => entry.key === value);
  return (
    <label className="budget-transfer-pot" style={{ '--pot-color': resolvePotMeta(value).color }}>
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {categories.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
      </select>
      <small>Stanje: {formatEur(selected?.balance ?? 0)}</small>
    </label>
  );
}

function TransferPreview({ transfer }) {
  const { source, sourceAfter, target, targetAfter } = transfer;
  if (!source || !target) return null;
  return (
    <table className="ui-table ks-budget-transfer-preview">
      <thead><tr><th scope="col">Kasa</th><th scope="col">Prije prenosa</th><th scope="col">Poslije prenosa</th></tr></thead>
      <tbody>{[[source, sourceAfter, 'Iz'], [target, targetAfter, 'U']].map(([pot, after, direction]) => (
        <tr key={direction}>
          <th scope="row">{direction} {pot.label}</th>
          <td>{formatTransferAmount(pot.balance)}</td>
          <td>{formatTransferAmount(after)}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

// Rucni prenos sredstava izmedju budzeta iste drzave (ukupan budzet ostaje isti).
function StateBudgetTransferForm({ simulationId, stateId, categories, onChanged, onDone = null, initialPot, desk = false, onBusyChange }) {
  const [from, setFrom] = useState(initialPot ?? 'industry');
  const [to, setTo] = useState(initialPot === 'military' ? 'industry' : 'military');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const transfer = describePotTransfer(categories, from, to, amount);
  const { available, tooMuch } = transfer;

  const submit = async (event) => {
    event.preventDefault();
    if (!transfer.valid || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    try {
      const result = await transferStateBudgetPot(simulationId, stateId, { from, to, amount: transfer.amount });
      setMessage({ tone: 'success', text: `Prebačeno ${formatEur(transfer.amount)}.` });
      setAmount('');
      onChanged(desk ? result.budgets : undefined);
      onDone?.(transfer.amount);
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      inFlight.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  return (
    <div className="budget-transfer-card">
      <p className="so-note">Ukupan budžet države se ne mijenja; novac prelazi iz jednog namjenskog budžeta u drugi.</p>
      <form className="budget-transfer" onSubmit={submit}>
        <PotSelect label="Iz budžeta" value={from} categories={categories} disabled={busy} onChange={setFrom} />
        <button type="button" className="budget-transfer-swap" aria-label="Zamijeni smjer" disabled={busy} onClick={() => { setFrom(to); setTo(from); }}>⇄</button>
        <PotSelect label="U budžet" value={to} categories={categories} disabled={busy} onChange={setTo} />
        <label className="budget-transfer-amount">
          <span>Iznos (EUR)</span>
          <input type="number" min="0" step="0.01" value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} />
          <div className="budget-transfer-quick">
            {QUICK_SHARES.map((share) => (
              <button key={share} type="button" onClick={() => setAmount(String(Math.round(available * share * 100) / 100))} disabled={available <= 0 || busy}>
                {share === 1 ? 'Sve' : `${share * 100}%`}
              </button>
            ))}
          </div>
        </label>
        {desk ? <TransferPreview transfer={transfer} /> : null}
        <GameButton type="submit" variant={desk ? 'primary' : 'secondary'} busy={busy} disabled={!transfer.valid}>{desk ? 'Potvrdi prenos' : 'Prebaci'}</GameButton>
      </form>
      {from === to ? <p className="form-message error">Izaberi dva različita budžeta.</p> : null}
      {tooMuch ? <p className="form-message error">U izvornom budžetu je dostupno najviše {formatEur(available)}.</p> : null}
      {message ? <p role={message.tone === 'error' ? 'alert' : 'status'} className={`form-message ${message.tone}`}>{message.text}</p> : null}
    </div>
  );
}

export default StateBudgetTransferForm;
