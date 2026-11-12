import { EVENT_KIND_LABELS, formatSigned } from '../../utils/diplomacyUi';

// Istorija dogadjaja odnosa (REQ-SW-371): akter, druga strana, promjena odnosa i reputacije.
function DiplomacyEventList({ events, names, emptyText = 'Jos nema diplomatskih dogadjaja.' }) {
  if (!events?.length) return <p className="muted-text">{emptyText}</p>;
  return (
    <ul className="diplomacy-events">
      {events.map((event) => (
        <li key={event.id}>
          <span className="diplomacy-event-turn">P{event.turnNumber}</span>
          <span className="diplomacy-event-kind">{EVENT_KIND_LABELS[event.kind] ?? event.kind}</span>
          <span>
            {names.get(event.stateAId) ?? event.stateAId}
            {event.stateBId !== null ? ` - ${names.get(event.stateBId) ?? event.stateBId}` : ''}
          </span>
          {event.note ? <span className="muted-text">{event.note}</span> : null}
          {event.relationDelta ? <span className={event.relationDelta > 0 ? 'delta-up' : 'delta-down'}>odnos {formatSigned(event.relationDelta)}</span> : null}
          {event.reputationDelta ? (
            <span className={event.reputationDelta > 0 ? 'delta-up' : 'delta-down'}>reputacija {formatSigned(event.reputationDelta)}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default DiplomacyEventList;
