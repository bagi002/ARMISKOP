import { useEffect, useState } from 'react';
import { saveStateBudgetShares } from '../../api/simulationStateFinanceApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import {
  describeShareDraft,
  fillRemainder,
  isDraftDirty,
  parseShares,
  sharesFromBudgets,
  summarizePots
} from '../../utils/stateBudgetPotsUi';
import DashCard from './DashCard';
import GovernmentBudgetCard from './GovernmentBudgetCard';
import StateBudgetAllocationBar from './StateBudgetAllocationBar';
import StateBudgetPotTile from './StateBudgetPotTile';
import StateBudgetTransferForm from './StateBudgetTransferForm';

function SummaryTile({ label, value, hint, tone = '' }) {
  return (
    <div className={`budget-summary-tile ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

// Pod-kartica "Budzeti" (REQ-SW-307): sazetak, kartica po budzetu sa procentom priliva, raspodela i prenos.
function StateBudgetPotsCard({ simulationId, stateId, budgets, onChanged }) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(stateId);
  const [draft, setDraft] = useState(() => sharesFromBudgets(budgets));
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setDraft(sharesFromBudgets(budgets)); }, [budgets]);

  if (!budgets?.enabled) {
    return <DashCard title="Budzeti"><p className="muted-text">Ova drzava nema podeljen budzet.</p></DashCard>;
  }
  const { categories, expectedIncome, total } = budgets;
  const status = describeShareDraft(draft, categories);
  const summary = summarizePots(budgets);
  const dirty = isDraftDirty(draft, categories);
  const changeShare = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      const result = await saveStateBudgetShares(simulationId, stateId, parseShares(draft));
      setMessage({ tone: 'success', text: result.corrected ? 'Sacuvano; procenti ispod minimuma su automatski podignuti.' : 'Procenti su sacuvani.' });
      onChanged();
    } catch (error) {
      setMessage({ tone: 'error', text: error.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="budget-pots-view">
      <section className="budget-summary">
        <SummaryTile label="Ukupno u budzetima" value={formatEur(total)} hint="zbir svih kasa = budzet drzave" />
        <SummaryTile label="Ocekivani priliv" value={`+${formatEur(expectedIncome)}`} hint="deli se po procentima" tone="is-good" />
        <SummaryTile label="Obaveze sledeceg obracuna" value={`-${formatEur(summary.mandatory)}`} hint="odrzavanje, rate, UN..." tone="is-bad" />
        <SummaryTile
          label="Upozorenja"
          value={summary.negative.length || summary.corrected.length ? `${summary.negative.length + summary.corrected.length}` : 'Nema'}
          hint={[summary.negative.length ? `u minusu: ${summary.negative.join(', ')}` : '', summary.corrected.length ? `sa minimumom: ${summary.corrected.join(', ')}` : ''].filter(Boolean).join(' | ') || 'svi budzeti pokrivaju obaveze'}
          tone={summary.negative.length ? 'is-bad' : summary.corrected.length ? 'is-warn' : ''}
        />
      </section>

      <div className="budget-pots-grid">
        {categories.map((entry) => (
          <StateBudgetPotTile key={entry.key} entry={entry} share={draft[entry.key]} expectedIncome={expectedIncome} canEdit={canEdit} onShareChange={changeShare} />
        ))}
      </div>

      <DashCard title="Raspodela priliva" meta={canEdit ? null : 'samo vlasnik drzave menja procente'} className="budget-allocation-card">
        <StateBudgetAllocationBar categories={categories} draft={draft} total={status.total} />
        <div className="budget-allocation-actions">
          <span className={`budget-pill ${status.total === 100 ? 'is-good' : 'is-bad'}`}>Zbir {status.total}% {status.total === 100 ? '' : '(mora biti 100%)'}</span>
          {dirty ? <span className="budget-pill is-warn">Nesacuvane izmene</span> : null}
          {canEdit ? (
            <div className="budget-allocation-buttons">
              <button type="button" className="button ghost" onClick={() => setDraft(fillRemainder(draft))} disabled={status.total === 100}>Dopuni do 100%</button>
              <button type="button" className="button ghost" onClick={() => setDraft(sharesFromBudgets(budgets))} disabled={!dirty}>Ponisti</button>
              <button type="button" className="button" disabled={!status.isValid || !dirty || saving} onClick={save}>{saving ? 'Cuvanje...' : 'Sacuvaj procente'}</button>
            </div>
          ) : null}
        </div>
        {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
      </DashCard>

      <GovernmentBudgetCard simulationId={simulationId} stateId={stateId} canEdit={canEdit} refreshKey={budgets} />

      {canEdit ? <StateBudgetTransferForm simulationId={simulationId} stateId={stateId} categories={categories} onChanged={onChanged} /> : null}

      <details className="budget-rules">
        <summary>Kako rade budzeti</summary>
        <ul>
          <li>Svako primanje drzave deli se po procentima priliva; novac u budzetu ostaje i za sledece poteze.</li>
          <li>Rashod se placa samo iz svog budzeta; ako u njemu nema dovoljno sredstava, akcija se odbija (na stranici akcije vidi se samo taj budzet).</li>
          <li>Obavezni rashodi poteza (odrzavanje, rate, UN) placaju se uvek, pa budzet moze otici u minus.</li>
          <li>Minimum je procenat koji pokriva obaveze sledeceg obracuna koje stanje budzeta ne pokriva; procenat ispod minimuma automatski se podize na pocetku poteza.</li>
          <li>Sa opcijom premijera "Godisnji budzet" vlada sama postavlja procente u ciklusu; rucna izmjena vazi do sledeceg redovnog ciklusa.</li>
        </ul>
      </details>
    </div>
  );
}

export default StateBudgetPotsCard;
