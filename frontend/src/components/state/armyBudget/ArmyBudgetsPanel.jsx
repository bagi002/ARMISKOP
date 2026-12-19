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
import { GameButton, StatTile, ErrorState, LoadingState, EmptyState } from '../../ui';


// Budzeti vojski na kartici Vojska stranice drzave (REQ-SW-388): sazetak, raspodjela priliva, kartica po vojsci, prenos.
function ArmyBudgetsPanel({ simulationId, stateId }) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(stateId);
  const { view, error, saveShares, transfer } = useArmyBudgets(simulationId, stateId);
  const [draft, setDraft] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setDraft(sharesDraftFromView(view)); }, [view]);

  if (!view) {
    return (
      <DashCard title="Budžeti vojski">
        <>{error ? <ErrorState message={error} /> : <LoadingState message="Učitavanje budžeta vojski…" />}</>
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
      setMessage({ tone: 'success', text: 'Procenti vojski su sačuvani.' });
    } catch (saveError) {
      setMessage({ tone: 'error', text: saveError.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="army-budgets-view">
      <section className="budget-summary">
        <StatTile label="Kasa Vojska" value={formatEur(view.military)} hint="budžeti vojski + neraspoređeno" />
        <StatTile label="Neraspoređeno" value={formatEur(view.unassigned.balance)} hint={`ministarstvo odbrane, ${view.unassigned.percent}% priliva`}
          tone={view.unassigned.balance < 0 ? 'red' : 'neutral'} />
        <StatTile label="Obaveze vojski / potez" value={`-${formatEur(obligations)}`} hint="plate, održavanje, rate" tone="red" />
        <StatTile label="Upozorenja" value={negative.length ? `${negative.length}` : 'Nema'}
          hint={negative.length ? `u minusu: ${negative.map((army) => army.name).join(', ')}` : 'nijedna vojska nije u minusu'}
          tone={negative.length ? 'red' : 'neutral'} />
      </section>

      {view.armies.length === 0 ? <EmptyState title="Nema vojski" message="Neraspoređenom kasom upravlja ministarstvo odbrane." /> : (
        <>
          <DashCard title="Raspodjela priliva kase Vojska" meta={canEdit ? null : 'samo vlasnik drzave mijenja procente'} className="budget-allocation-card">
            <ArmyBudgetAllocationBar armies={view.armies} draft={draft} total={total} />
            <div className="budget-allocation-actions">
              <span className={`budget-pill ${total > 100 ? 'is-bad' : 'is-good'}`}>Vojskama {total}%{total > 100 ? ' (najvise 100%)' : ''}</span>
              {dirty ? <span className="budget-pill is-warn">Nesačuvane izmjene</span> : null}
              {canEdit ? (
                <div className="budget-allocation-buttons">
                  <GameButton variant="ghost" onClick={() => setDraft(equalSharesDraft(view))}>Jednako svima</GameButton>
                  <GameButton variant="ghost" onClick={() => setDraft(sharesDraftFromView(view))} disabled={!dirty}>Poništi</GameButton>
                  <GameButton variant="primary" onClick={save} disabled={!dirty || total > 100 || saving}>{saving ? 'Čuvanje...' : 'Sačuvaj procente'}</GameButton>
                </div>
              ) : null}
            </div>
            {message ? <p className={`form-message ${message.tone}`}>{message.text}</p> : null}
          </DashCard>

          <div className="army-budget-grid">
            {view.armies.map((army, index) => (
              <ArmyBudgetCard key={army.armyId} simulationId={simulationId} army={army} color={resolveArmyColor(index)}
                share={draft[army.armyId]} canEdit={canEdit} onShareChange={changeShare} />
            ))}
          </div>

          {canEdit ? (
            <DashCard title="Prenos novca" meta="kasa Vojska se ne mijenja" className="budget-transfer-card">
              <ArmyBudgetTransferForm view={view} onTransfer={transfer} />
            </DashCard>
          ) : null}
        </>
      )}

      <details className="budget-rules">
        <summary>Kako rade budžeti vojski</summary>
        <ul>
          <li>Priliv kase Vojska dijeli se vojskama po procentima; ostatak ostaje ministarstvu odbrane (neraspoređeno).</li>
          <li>Plate i održavanje vojske plaćaju se iz njenog budžeta i kada ode u minus; rata ugovora čeka ako budžet ne pokriva ratu.</li>
          <li>Kupovina, modernizacija, potpis ugovora i ranija uplata smiju potrošiti samo ono što ostane poslije obaveza sljedećeg obračuna.</li>
          <li>Vazduhoplovne baze i ugovori bez vojske plaćaju se iz neraspoređenog dijela.</li>
        </ul>
      </details>
    </div>
  );
}

export default ArmyBudgetsPanel;
