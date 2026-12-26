import { confederationDeskPath } from '../../utils/confederationDeskUi';
import { describeDraftBlocker } from '../../utils/budgetShareDraftUi';
import {
  MAX_CONTRIBUTION, describeMemberResors, describeRecommendationChanges, describeStatus, hasNoOwnBudget
} from '../../utils/confederationBudgetRequestUi';
import { Chip, GameButton } from '../ui';
import BudgetRequestFields from './BudgetRequestFields';
import BudgetShareEditor from './BudgetShareEditor';
import RecommendationFulfilment from './RecommendationFulfilment';

function LatestRequest({ latest }) {
  if (!latest) return null;
  return (
    <div className="ks-kf-rec-latest">
      <div className="budget-request-compliance">
        <span className="ks-kf-rec-label">Posljednja preporuka:</span>
        <Chip tone={describeStatus(latest).tone}>Potez {latest.createdTurn}</Chip>
        {latest.customShares ? <Chip tone="gold">Zadato ručno</Chip> : null}
      </div>
      <p className="ks-kf-rec-fulfilment"><span className="ks-kf-rec-label">Republika ispunjava:</span> <RecommendationFulfilment request={latest} detailed /></p>
      {latest.uptake ? <p>{latest.uptake.text}</p> : null}
      {latest.rows?.length ? <p className="ui-muted">{describeRecommendationChanges(latest.rows)}</p> : null}
      {latest.note ? <p className="ks-kf-rec-latest-note">Poruka: {latest.note}</p> : null}
    </div>
  );
}

function spendingCaption({ turnCount, fromTurn, toTurn }) {
  if (!(turnCount > 0)) return 'Republika još nije trošila iz kasa.';
  return `Uloženo u ${turnCount} ${turnCount === 1 ? 'potezu' : 'poteza'} (${fromTurn}–${toTurn})`;
}

// Preporuka jednoj republici (REQ-SW-1344, REQ-SW-1347, REQ-SW-1478): raspodjela, šta preuzima, poruka i slanje.
// Kad slanje nije moguće, na vrhu stoji razlog i radnja koja ga uklanja.
function ConfederationBudgetMemberPanel({ member, simulationId, stateId, canEdit, busy, draft, onChange, onTogglePot, onCopyToAll, onSend }) {
  if (!member) return <div className="ks-kf-rec-detail is-empty"><p className="ui-muted">Izaberi republiku sa lijeve strane.</p></div>;
  const spending = member.spending ?? { byPot: {}, shares: {}, balances: {}, total: 0, turnCount: 0 };
  const editable = canEdit && !member.blockedReason && !busy;
  const blocker = describeDraftBlocker(draft);
  const path = (destination) => confederationDeskPath(simulationId, stateId, destination, member.stateId);

  return (
    <section className="ks-kf-rec-detail" aria-label={`Budžet za ${member.name}`}>
      <header className="ks-kf-rec-detail-head">
        <div>
          <h3>{member.name}</h3>
          <p className="ui-muted">Daje KF {member.contributionPercent}% prihoda · raspoređuje {Math.round((member.memberDelegated ?? 0) * 100)}%</p>
        </div>
        <GameButton size="small" to={path('rules')}>Pravila resora</GameButton>
      </header>

      {member.blockedReason ? (
        <div className="ks-kf-rec-notice">
          <p>{hasNoOwnBudget(member)
            ? `Daje KF ${member.contributionPercent}% prihoda, pa nema šta da raspoređuje. Preporuka se šalje kad je doprinos najviše ${MAX_CONTRIBUTION}%.`
            : member.blockedReason}</p>
          {canEdit && hasNoOwnBudget(member) ? <GameButton size="small" variant="primary" to={path('contributions')}>Promijeni doprinos</GameButton> : null}
        </div>
      ) : null}

      <div className="ks-kf-rec-scroll">
        <BudgetShareEditor who={member.name} current={member.shares} currentLabel="Sada" spending={spending} caption={spendingCaption(spending)}
          draft={draft.shares} editable={editable} onChange={(shares) => onChange({ shares })} />
        <BudgetRequestFields who={member.name} pots={draft.pots} recommended={member.recommendedPots} note={draft.note} editable={editable}
          hint={member.education?.note ? `Obrazovanje: ${member.education.note}.` : null} onTogglePot={onTogglePot} onNoteChange={(note) => onChange({ note })} />
        <LatestRequest latest={member.latest} />
        <div className="ks-kf-rec-resors" aria-label="Prava republike">
          <span className="ks-kf-rec-label">Prava:</span>
          {describeMemberResors(member).map((item) => <Chip key={item.key} tone={item.tone}>{item.label}</Chip>)}
        </div>
      </div>

      {canEdit && member.blockedReason ? null : (
        <footer className="ks-kf-rec-actions">
          {canEdit ? (
            <>
              <GameButton variant="primary" disabled={!editable || Boolean(blocker)} onClick={onSend}>Pošalji: {member.name}</GameButton>
              <GameButton onClick={onCopyToAll}>Prenesi na sve republike</GameButton>
              {blocker ? <p className="ks-kf-rec-blocked">{blocker}</p> : null}
            </>
          ) : <p className="ui-muted">Samo vlasnik konfederacije šalje preporuke.</p>}
        </footer>
      )}
    </section>
  );
}

export default ConfederationBudgetMemberPanel;
