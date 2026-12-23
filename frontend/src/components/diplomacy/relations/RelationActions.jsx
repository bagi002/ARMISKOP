import { embassyPath } from '../../../utils/embassyUi';
import { GameButton, LockedAction } from '../../ui';

const NOTHING = Object.freeze([]);

// Sve radnje prema izabranoj drzavi na jednom mjestu; razlog zabrane je napisan, ne samo u tooltipu.
// `onOpenEmbassy`: ambasada se vodi u odjeljku istog dosijea, bez odlaska na stranicu domaćina (REQ-SW-1364).
// offerVariant null i omit: radnja vec stoji na drugom mjestu istog prikaza.
function RelationActions({ simulationId, stateId, row, unification, canAct, busy, access, onAction, offerVariant = 'primary', offerLabel = 'Ponudi sporazum', omit = NOTHING, onOpenEmbassy = null }) {
  if (!canAct) return <p className="rel-dim">Samo vlasnik države šalje ponude.</p>;
  const embassyLabel = row.embassy ? `Ambasada nv. ${row.embassy.level}` : 'Otvori ambasadu';
  const blockers = [
    row.embassyBlocker && !omit.includes('embassy') ? ['Ambasada', row.embassyBlocker] : null,
    unification?.blocker ? ['Ujedinjenje', unification.blocker] : null
  ].filter(Boolean);

  return (
    <div className="rel-actions">
      <div className="rel-action-buttons">
        {offerVariant ? <GameButton size="small" variant={offerVariant} disabled={busy} onClick={() => onAction('treaty', row.stateId)}>{offerLabel}</GameButton> : null}
        {omit.includes('embassy') ? null : row.embassyBlocker ? <LockedAction reason={row.embassyBlocker}>{embassyLabel}</LockedAction> : onOpenEmbassy ? (
          <GameButton size="small" onClick={onOpenEmbassy}>{embassyLabel}</GameButton>
        ) : (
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
        {omit.includes('ultimatum') ? null : <GameButton size="small" variant="danger" disabled={busy} onClick={() => onAction('ultimatum', row.stateId)}>Ultimatum</GameButton>}
        {access?.usesSeats && !row.atWar ? <GameButton size="small" variant="danger" disabled={busy} onClick={() => onAction('war', row.stateId)}>Objavi rat</GameButton> : null}
      </div>
      {blockers.map(([label, reason]) => <p key={label} className="rel-blocker">{label}: {reason}</p>)}
    </div>
  );
}

export default RelationActions;
