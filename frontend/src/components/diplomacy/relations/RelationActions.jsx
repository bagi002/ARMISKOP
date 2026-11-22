import { embassyPath } from '../../../utils/embassyUi';
import { GameButton, LockedAction } from '../../ui';

// Sve radnje prema izabranoj drzavi na jednom mjestu; razlog zabrane je napisan, ne samo u tooltipu.
function RelationActions({ simulationId, stateId, row, unification, canAct, busy, access, onAction }) {
  if (!canAct) return <p className="rel-dim">Samo vlasnik drzave salje ponude.</p>;
  const embassyLabel = row.embassy ? `Ambasada nv. ${row.embassy.level}` : 'Otvori ambasadu';
  const blockers = [
    row.embassyBlocker ? ['Ambasada', row.embassyBlocker] : null,
    unification?.blocker ? ['Ujedinjenje', unification.blocker] : null
  ].filter(Boolean);

  return (
    <div className="rel-actions">
      <div className="rel-action-buttons">
        <GameButton size="small" variant="primary" disabled={busy} onClick={() => onAction('treaty', row.stateId)}>Ponudi sporazum</GameButton>
        {row.embassyBlocker ? <LockedAction reason={row.embassyBlocker}>{embassyLabel}</LockedAction> : (
          <GameButton size="small" to={embassyPath(simulationId, {
            hostId: row.stateId,
            senderId: stateId,
            hasFullPage: !access.usesSeats || access.ownsState(row.stateId)
          })}>
            {embassyLabel}
          </GameButton>
        )}
        {unification?.blocker ? <LockedAction reason={unification.blocker}>Ponudi ujedinjenje</LockedAction> : null}
        {unification && !unification.blocker ? (
          <GameButton size="small" disabled={busy} onClick={() => onAction('unification', row.stateId)}>Ponudi ujedinjenje</GameButton>
        ) : null}
        <GameButton size="small" variant="danger" disabled={busy} onClick={() => onAction('ultimatum', row.stateId)}>Ultimatum</GameButton>
      </div>
      {blockers.map(([label, reason]) => <p key={label} className="rel-blocker">{label}: {reason}</p>)}
    </div>
  );
}

export default RelationActions;
