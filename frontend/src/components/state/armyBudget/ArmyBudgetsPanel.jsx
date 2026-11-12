import { useEffect, useState } from 'react';
import useArmyBudgets from '../../../hooks/useArmyBudgets';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import { formatEur } from '../../../utils/cityEconomyUi';
import {
  equalSharesDraft,
  isSharesDraftDirty,
  parseSharesDraft,
  resolveArmyColor,
  sharesDraftFromView,
  sumObligations,
  sumSharesDraft
} from '../../../utils/armyBudgetUi';
import DashCard from '../DashCard';
import ArmyBudgetAllocationBar from './ArmyBudgetAllocationBar';
import ArmyBudgetCard from './ArmyBudgetCard';
import ArmyBudgetTransferForm from './ArmyBudgetTransferForm';

function SummaryTile({ label, value, hint, tone = '' }) {
  return (
    <div className={`budget-summary-tile ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

// Budzeti vojski na kartici Vojska stranice drzave (REQ-SW-388): sazetak, raspodjela priliva, kartica po vojsci, prenos.
function ArmyBudgetsPanel({ simulationId, stateId }) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(stateId);
  const { view, error, loading, saveShares, transfer } = useArmyBudgets(simulationId, stateId);
  const [draft, setDraft] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setDraft(sharesDraftFromView(view)); }, [view]);

  if (!view) {
    return (
      <DashCard title="Budzeti vojski">
        <p className={error ? 'form-message error' : 'muted-text'}>{error || (loading ? 'Ucitavanje...' : '')}</p>
      </DashCard>
    );
  }
  const total = sumSharesDraft(draft);
  const dirty = isSharesDraftDirty(draft, view);
  const obligations = sumObligations(view);
  const negative = view.armies.filter((army) => army.balance < 0);
  const changeShare = (armyId, value) => setDraft((current) => ({ ...current, [armyId]: value }));

  const save = async () => {
    setSaving(true);
    try {
      await saveShares(parseSharesDraft(draft));
      setMessage({ tone: 'success', text: 'Procenti vojski su sacuvani.' });
    } catch (saveError) {
      setMessage({ tone: 'error', text: saveError.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="army-budgets-view">
      <section className="budget-summary">
        <SummaryTile label="Kasa Vojska" value={formatEur(view.military)} hint="budzeti vojski + nerasporedjeno" />
        <SummaryTile label="Nerasporedjeno" value={formatEur(view.unassigned.balance)} hint={`ministarstvo odbrane, ${view.unassigned.percent}% priliva`}
          tone={view.unassigned.balance < 0 ? 'is-bad' : ''} />
        <SummaryTile label="Obaveze vojski / potez" value={`-${formatEur(obligations)}`} hint="plate, odrzavanje, rate" tone="is-bad" />
        <SummaryTile label="Upozorenja" value={negative.length ? `${negative.length}` : 'Nema'}
          hint={negative.length ? `u minusu: ${negative.map((army) => army.name).join(', ')}` : 'nijedna vojska nije u minusu'}
          tone={negative.length ? 'is-bad' : ''} />
      </section>

      {view.armies.length === 0 ? <DashCard title="Budzeti vojski"><p className="muted-text">Drzava nema vojski.</p></DashCard> : (
        <>
          <div className="army-budget-grid">
            {view.armies.map((army, index) => (
              <ArmyBudgetCard key={army.armyId} simulationId={simulationId} army={army} color={resolveArmyColor(index)}
                share={draft[army.armyId]} canEdit={canEdit} onShareChange={changeShare} />
            ))}
          </div>

          <DashCard title="Raspodjela priliva kase Vojska" meta={canEdit ? null : 'samo vlasnik drzave mijenja procente'} className="budget-allocation-card">
            <ArmyBudgetAllocationBar armies={view.armies} draft={draft} total={total} />
            <div className="budget-allocation-actions">
              <span className={`budget-pill ${total > 100 ? 'is-bad' : 'is-good'}`}>Vojskama {total}%{total > 100 ? ' (najvise 100%)' : ''}</span>
              {dirty ? <span className="budget-pill is-warn">Nesacuvane izmjene</span> : null}
              {canEdit ? (
                <div className="budget-allocation-buttons">
                  <button type="button" className="button ghost" onClick={() => setDraft(equalSharesDraft(view))}>Jednako svima</button>
                  <button type="button" className="button ghost" onClick={() => setDraft(sharesDraftFromView(view))} disabled={!dirty}>Ponisti</button>
                  <button type="button" className="button" onClick={save} disabled={!dirty || total > 100 || saving}>{saving ? 'Cuvanje...' : 'Sacuvaj procente'}</button>
                </div>
              ) : null}
            </div>
            {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
          </DashCard>

          {canEdit ? (
            <DashCard title="Prenos novca" meta="kasa Vojska se ne mijenja" className="budget-transfer-card">
              <ArmyBudgetTransferForm view={view} onTransfer={transfer} />
            </DashCard>
          ) : null}
        </>
      )}

      <details className="budget-rules">
        <summary>Kako rade budzeti vojski</summary>
        <ul>
          <li>Priliv kase Vojska dijeli se vojskama po procentima; ostatak ostaje ministarstvu odbrane (nerasporedjeno).</li>
          <li>Plate i odrzavanje vojske placaju se iz njenog budzeta i kada ode u minus; rata ugovora ceka ako budzet ne pokriva ratu.</li>
          <li>Kupovina, modernizacija, potpis ugovora i ranija uplata smiju potrositi samo ono sto ostane posle obaveza sledeceg obracuna.</li>
          <li>Vazduhoplovne baze i ugovori bez vojske placaju se iz nerasporedjenog dijela.</li>
        </ul>
      </details>
    </div>
  );
}

export default ArmyBudgetsPanel;
