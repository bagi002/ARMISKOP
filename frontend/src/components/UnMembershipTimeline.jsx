import { formatUnInGameDate, resolveUnMembershipEventLabel } from '../utils/simulationUnUi';

function UnMembershipTimeline({ events }) {
  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Hronologija clanstva</h3>
        <p className="muted-text">Svaki prijem, odbijanje, istupanje i iskljucenje ostaje trajno zabelezen.</p>
      </header>

      {events.length > 0 ? (
        <ul className="un-timeline">
          {events.map((event) => (
            <li key={event.id} className={`un-timeline-item ${event.eventType}`}>
              <span className="un-timeline-date">{formatUnInGameDate(event.eventYear, event.eventMonth)}</span>
              <strong>{event.stateName}</strong>
              <span className="un-timeline-label">{resolveUnMembershipEventLabel(event.eventType)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">Jos nema zabelezenih promena clanstva.</p>
      )}
    </section>
  );
}

export default UnMembershipTimeline;
