import { useState } from 'react';
import { repayStateDebt } from '../../api/simulationStateFinanceApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import DashCard from './DashCard';
import StateDebtTable from './StateDebtTable';

function SummaryTile({ label, value, tone = '' }) {
  return (
    <div className={`state-loan-tile ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// Krediti drzave: dug i rata po potezu, MMF i krediti drugih drzava, reparacije i potrazivanja (REQ-SW-264);
// prijevremena otplata ostatka sa ugovorenom kamatom iz spoljne kase (REQ-SW-429).
function StateLoansCard({ simulationId, stateId, debts, onChanged }) {
  const { ownsState } = useMultiplayer();
  const [busyKey, setBusyKey] = useState('');
  const [message, setMessage] = useState(null);
  const owed = [...debts.imf, ...debts.creditsTaken, ...debts.reparationsOwed];
  const receivable = [...debts.creditsGiven, ...debts.reparationsReceived];
  const { owedSummary, receivableSummary } = debts;

  const repay = async (row) => {
    if (!window.confirm(`Otplatiti odmah ostatak ${formatEur(row.remainingAmount)} iz spoljne kase?`)) return;
    setBusyKey(`${row.kind}-${row.id}`);
    try {
      await repayStateDebt(simulationId, stateId, { kind: row.kind, id: row.id });
      setMessage({ tone: 'success', text: `Dug otplacen (${formatEur(row.remainingAmount)}).` });
      await onChanged?.();
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setBusyKey('');
    }
  };

  return (
    <DashCard title="Krediti i rate" meta="1 rata = 1 potez" className="state-loans-card">
      <div className="state-loan-tiles">
        <SummaryTile label={`Nas dug (${owedSummary.activeCount} aktivnih)`} value={formatEur(owedSummary.remainingAmount)} tone={owedSummary.remainingAmount > 0 ? 'is-debt' : ''} />
        <SummaryTile label="Mi placamo po potezu" value={formatEur(owedSummary.installmentPerTurn)} tone={owedSummary.installmentPerTurn > 0 ? 'is-debt' : ''} />
        <SummaryTile label={`Drugi nam duguju (${receivableSummary.activeCount} aktivnih)`} value={formatEur(receivableSummary.remainingAmount)} tone={receivableSummary.remainingAmount > 0 ? 'is-credit' : ''} />
        <SummaryTile label="Nama stize po potezu" value={formatEur(receivableSummary.installmentPerTurn)} tone={receivableSummary.installmentPerTurn > 0 ? 'is-credit' : ''} />
      </div>
      {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
      <h3 className="state-loan-heading">Sta drzava otplacuje</h3>
      {owed.length > 0 ? (
        <StateDebtTable rows={owed} counterpartLabel="Poverilac" onRepay={simulationId && ownsState(stateId) ? repay : null} busyKey={busyKey} />
      ) : (
        <p className="muted-text">Drzava nema kredita ni obaveza na rate.</p>
      )}
      {receivable.length > 0 ? (
        <>
          <h3 className="state-loan-heading">
            Sta drugi otplacuju nama <small>{formatEur(receivableSummary.installmentPerTurn)} po potezu stize u budzet pri obracunu</small>
          </h3>
          <StateDebtTable rows={receivable} counterpartLabel="Duznik" />
        </>
      ) : null}
    </DashCard>
  );
}

export default StateLoansCard;
