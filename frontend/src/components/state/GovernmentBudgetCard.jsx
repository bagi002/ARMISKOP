import { useEffect, useState } from 'react';
import { fetchGovernmentBudget, saveBudgetOverride, saveStrategyProfile } from '../../api/simulationGovernmentApi';
import { formatEur } from '../../utils/cityEconomyUi';
import DashCard from './DashCard';

function ProposalTable({ proposals }) {
  return (
    <table className="state-econ-table government-budget-table">
      <thead>
        <tr><th>Kasa</th><th>Obavezno</th><th>Zeljeno</th><th>Tezina</th><th>Bilo</th><th>Novo</th><th>Obrazlozenje</th></tr>
      </thead>
      <tbody>
        {proposals.map((line) => (
          <tr key={line.key}>
            <td>{line.label}</td>
            <td>{formatEur(line.mandatory)}</td>
            <td>{formatEur(line.desired)}</td>
            <td>{line.weight}</td>
            <td>{line.currentShare}%</td>
            <td><strong>{line.share}%</strong></td>
            <td className="muted-text">{line.reasons.join(', ') || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function describeCycle(cycle) {
  return `Potez ${cycle.turnNumber}: ${cycle.trigger}${cycle.applied ? '' : ' (samo predlog)'}`;
}

// Budzet vlade (REQ-SW-412, REQ-SW-417): profil, poslednji ciklus premijera sa predlozima ministara i GM zakljucavanje.
function GovernmentBudgetCard({ simulationId, stateId, canEdit, refreshKey, onChanged }) {
  const [record, setRecord] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchGovernmentBudget(simulationId, stateId)
      .then((data) => { if (active) setRecord(data); })
      .catch((error) => { if (active) setMessage({ tone: 'error', text: error.message }); });
    return () => { active = false; };
  }, [simulationId, stateId, refreshKey]);

  const run = async (work) => {
    setBusy(true);
    try {
      setRecord(await work());
      setMessage(null);
      onChanged?.();
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setBusy(false);
    }
  };

  if (!record) return message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null;
  const [latest, ...older] = record.cycles;
  const profileLabel = record.profiles.find((profile) => profile.key === record.profile)?.label ?? record.profile;

  return (
    <DashCard title="Budzet vlade" meta={`profil: ${profileLabel}`} className="government-budget-card">
      <div className="budget-allocation-actions">
        <label>
          Profil (GM)
          <select value={record.gmProfile} disabled={!canEdit || busy} onChange={(event) => run(() => saveStrategyProfile(simulationId, stateId, event.target.value))}>
            {record.profiles.map((profile) => <option key={profile.key} value={profile.key}>{profile.label}</option>)}
          </select>
        </label>
        {record.budgetOptionEnabled ? (
          <span className="budget-pill">Ciklus {record.cycleTurns} poteza; sledeci redovni u potezu {record.nextRegularTurn}</span>
        ) : (
          <span className="budget-pill is-warn">Premijer nema ukljucenu opciju "Godisnji budzet"</span>
        )}
        {record.locked ? <span className="budget-pill is-warn">GM je pregazio procente do poteza {record.overrideUntil}</span> : null}
        {canEdit && record.budgetOptionEnabled ? (
          <button type="button" className="button ghost" disabled={busy} onClick={() => run(() => saveBudgetOverride(simulationId, stateId, !record.locked))}>
            {record.locked ? 'Ukini pregazenje' : 'Pregazi (zakljucaj procente)'}
          </button>
        ) : null}
      </div>
      {latest ? (
        <>
          <p className="muted-text">{describeCycle(latest)}; prognoza priliva {formatEur(latest.forecast?.expectedIncome ?? 0)}/potez.</p>
          <ProposalTable proposals={latest.proposals ?? []} />
          {older.length ? <ul className="muted-text">{older.map((cycle) => <li key={cycle.id}>{describeCycle(cycle)}</li>)}</ul> : null}
        </>
      ) : (
        <p className="muted-text">Premijer jos nije pravio budzet.</p>
      )}
      {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
    </DashCard>
  );
}

export default GovernmentBudgetCard;
