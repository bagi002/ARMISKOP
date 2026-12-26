import { averageShares, describeDraftBlocker } from '../../utils/budgetShareDraftUi';
import { confederationDeskPath } from '../../utils/confederationDeskUi';
import { MAX_CONTRIBUTION, hasNoOwnBudget, shortBlockedLabel, summarizeBulkRecipients } from '../../utils/confederationBudgetRequestUi';
import { GameButton } from '../ui';
import BudgetRequestFields from './BudgetRequestFields';
import BudgetShareEditor from './BudgetShareEditor';

const MODES = [
  { key: true, label: 'Isti procenti svima' },
  { key: false, label: 'Svaka polazi od svoje raspodjele' }
];

// Ista preporuka svim republikama koje je mogu primiti (REQ-SW-1346, REQ-SW-1478).
function ConfederationBudgetBulkPanel({ members, simulationId, stateId, canEdit, busy, draft, onChange, onTogglePot, onSendAll }) {
  const { eligible, skipped } = summarizeBulkRecipients(members);
  const editable = canEdit && !busy && eligible.length > 0;
  const blocker = describeDraftBlocker({ pots: draft.pots, shares: draft.useShares ? draft.shares : averageShares([]) });
  const withoutBudget = skipped.filter(hasNoOwnBudget);

  return (
    <section className="ks-kf-rec-detail ks-kf-bulk-panel" aria-label="Budžet svih republika">
      <header className="ks-kf-rec-detail-head">
        <div>
          <h3>Sve republike</h3>
          <p className="ui-muted">{eligible.length ? `Dobijaju: ${eligible.map(({ name }) => name).join(', ')}` : 'Nijedna republika sada ne može dobiti preporuku.'}</p>
        </div>
      </header>

      {skipped.length ? (
        <div className="ks-kf-rec-notice">
          <p>Bez preporuke: {skipped.map((member) => `${member.name} (${shortBlockedLabel(member).toLowerCase()})`).join(', ')}.
            {withoutBudget.length ? ` Republika ima svoj budžet kad daje KF najviše ${MAX_CONTRIBUTION}% prihoda.` : ''}</p>
          {canEdit && withoutBudget.length ? (
            <GameButton size="small" variant={eligible.length ? 'secondary' : 'primary'} to={confederationDeskPath(simulationId, stateId, 'contributions')}>Promijeni doprinose</GameButton>
          ) : null}
        </div>
      ) : null}

      <div className="ks-kf-rec-scroll">
        <div className="ks-kf-rec-pot-list" role="radiogroup" aria-label="Procenti">
          {MODES.map((mode) => (
            <label key={mode.label}>
              <input type="radio" name="kf-bulk-mode" checked={draft.useShares === mode.key} disabled={!editable} onChange={() => onChange({ useShares: mode.key })} />
              <span>{mode.label}</span>
            </label>
          ))}
        </div>
        {draft.useShares ? (
          <BudgetShareEditor who="Sve republike" current={averageShares(eligible.length ? eligible : members)} currentLabel="Prosjek sada"
            draft={draft.shares} editable={editable} onChange={(shares) => onChange({ shares })} />
        ) : <p className="ui-muted ks-kf-rec-hint">Svaka republika dobija svoje procente: označene kase rastu, a ostale se srazmjerno smanjuju.</p>}
        <BudgetRequestFields who="Sve republike" pots={draft.pots} note={draft.note} editable={editable} onTogglePot={onTogglePot} onNoteChange={(note) => onChange({ note })} />
      </div>

      {canEdit && !eligible.length ? null : (
        <footer className="ks-kf-rec-actions">
          {canEdit ? (
            <>
              <GameButton variant="primary" disabled={!editable || Boolean(blocker)} onClick={onSendAll}>Pošalji republikama ({eligible.length})</GameButton>
              {blocker ? <p className="ks-kf-rec-blocked">{blocker}</p> : null}
            </>
          ) : <p className="ui-muted">Samo vlasnik konfederacije šalje preporuke.</p>}
        </footer>
      )}
    </section>
  );
}

export default ConfederationBudgetBulkPanel;
