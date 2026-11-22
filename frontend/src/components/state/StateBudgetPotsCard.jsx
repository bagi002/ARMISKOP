import { useEffect, useState } from 'react';
import { saveStateBudgetShares } from '../../api/simulationStateFinanceApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeShareDraft, fillRemainder, isDraftDirty, parseShares, sharesFromBudgets, summarizePots } from '../../utils/stateBudgetPotsUi';
import { describeShareChanges } from '../../utils/stateMoneyFlowUi';
import { EmptyState, GameButton, GameModal, GamePanel, StatTile } from '../ui';
import StateBudgetAllocationBar from './StateBudgetAllocationBar';
import StateBudgetPotTile from './StateBudgetPotTile';
import StateBudgetTransferForm from './StateBudgetTransferForm';

function ChangePreview({ changes }) {
  if (!changes.length) return null;
  return (
    <div className="se-changes" aria-live="polite">
      <span className="ui-eyebrow">Sta se mijenja pri cuvanju</span>
      <ul>
        {changes.map((change) => (
          <li key={change.key}>
            <span>{change.label}</span>
            <b>{change.from}% → {change.to}%</b>
            <small className={change.inflowDelta < 0 ? 'is-negative' : 'is-positive'}>{change.inflowText} po potezu</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Tema "Budzeti" (REQ-SW-307, REQ-SW-623): pokazatelji, budzet po kartici sa klizacem procenta i pokrivenoscu
// obaveza, raspodjela priliva sa pregledom izmjena prije cuvanja i prenos izmedju budzeta u modalu.
function StateBudgetPotsCard({ simulationId, stateId, budgets, onChanged }) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(stateId);
  const [draft, setDraft] = useState(() => sharesFromBudgets(budgets));
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [isTransferOpen, setTransferOpen] = useState(false);

  useEffect(() => { setDraft(sharesFromBudgets(budgets)); }, [budgets]);

  if (!budgets?.enabled) return <EmptyState title="Budzet nije podijeljen" message="Ova drzava nema namjenske budzete." />;
  const { categories, expectedIncome, total } = budgets;
  const status = describeShareDraft(draft, categories);
  const summary = summarizePots(budgets);
  const dirty = isDraftDirty(draft, categories);
  const warnings = summary.negative.length + summary.corrected.length;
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
      <div className="se-kpis">
        <StatTile label="Ukupno u budzetima" value={formatEur(total)} hint="zbir svih kasa = budzet drzave" tone="gold" />
        <StatTile label="Ocekivani priliv" value={`+${formatEur(expectedIncome)}`} hint="dijeli se po procentima" tone="green" />
        <StatTile label="Obaveze sljedeceg obracuna" value={`−${formatEur(summary.mandatory)}`} hint="odrzavanje, rate, UN..." tone="red" />
        <StatTile label="Upozorenja" value={warnings ? String(warnings) : 'Nema'} tone={summary.negative.length ? 'red' : warnings ? 'gold' : 'neutral'}
          hint={[summary.negative.length ? `u minusu: ${summary.negative.join(', ')}` : '', summary.corrected.length ? `sa minimumom: ${summary.corrected.join(', ')}` : ''].filter(Boolean).join(' · ') || 'svi budzeti pokrivaju obaveze'} />
      </div>

      <GamePanel className="budget-allocation-card" eyebrow={canEdit ? 'Odluka' : 'samo vlasnik drzave mijenja procente'} title="Raspodjela priliva" accent="gold" chamfered={false}>
        <StateBudgetAllocationBar categories={categories} draft={draft} total={status.total} />
        <ChangePreview changes={describeShareChanges(draft, categories, expectedIncome)} />
        <div className="budget-allocation-actions">
          <span className={`budget-pill ${status.total === 100 ? 'is-good' : 'is-bad'}`}>Zbir {status.total}% {status.total === 100 ? '' : '(mora biti 100%)'}</span>
          {canEdit ? (
            <div className="budget-allocation-buttons">
              <GameButton variant="ghost" onClick={() => setTransferOpen(true)}>⇄ Prenesi izmedju budzeta</GameButton>
              <GameButton variant="ghost" onClick={() => setDraft(fillRemainder(draft))} disabled={status.total === 100}>Dopuni do 100%</GameButton>
              <GameButton variant="ghost" onClick={() => setDraft(sharesFromBudgets(budgets))} disabled={!dirty}>Ponisti</GameButton>
              <GameButton variant="primary" disabled={!status.isValid || !dirty || saving} onClick={save}>{saving ? 'Cuvanje...' : 'Sacuvaj procente'}</GameButton>
            </div>
          ) : null}
        </div>
        {message ? <p className={`so-note${message.tone === 'error' ? ' is-error' : ''}`} role="status">{message.text}</p> : null}
      </GamePanel>

      <div className="budget-pots-grid">
        {categories.map((entry) => (
          <StateBudgetPotTile key={entry.key} entry={entry} share={draft[entry.key]} expectedIncome={expectedIncome} canEdit={canEdit} onShareChange={changeShare} />
        ))}
      </div>

      <details className="budget-rules">
        <summary>Kako rade budzeti</summary>
        <ul>
          <li>Svako primanje drzave dijeli se po procentima priliva; novac u budzetu ostaje i za sljedece poteze.</li>
          <li>Rashod se placa samo iz svog budzeta; ako u njemu nema dovoljno sredstava, akcija se odbija.</li>
          <li>Obavezni rashodi poteza (odrzavanje, rate, UN) placaju se uvijek, pa budzet moze otici u minus.</li>
          <li>Minimum je procenat koji pokriva obaveze sljedeceg obracuna koje stanje budzeta ne pokriva; procenat ispod minimuma automatski se podize na pocetku poteza.</li>
          <li>Sa opcijom premijera "Godisnji budzet" vlada sama postavlja procente u ciklusu; rucna izmjena vazi do sljedeceg redovnog ciklusa.</li>
        </ul>
      </details>

      <GameModal isOpen={isTransferOpen} eyebrow="Budzeti" title="Prenos izmedju budzeta" onClose={() => setTransferOpen(false)}>
        <StateBudgetTransferForm simulationId={simulationId} stateId={stateId} categories={categories} onChanged={onChanged} onDone={() => setTransferOpen(false)} />
      </GameModal>
    </div>
  );
}

export default StateBudgetPotsCard;
