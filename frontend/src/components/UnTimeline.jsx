import { useMemo, useState } from 'react';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { UN_TIMELINE_FILTERS, buildUnTimeline, filterUnTimeline } from '../utils/unTimelineUi';

function UnTimeline({ unOrganization }) {
  const [filterKey, setFilterKey] = useState('all');
  const allEvents = useMemo(() => buildUnTimeline(unOrganization), [unOrganization]);
  const events = filterUnTimeline(allEvents, filterKey);

  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Hronologija UN</h3>
        <p className="muted-text">
          Prijemi i izlasci iz clanstva, predlozene, usvojene, odbijene i ukinute rezolucije i odobreni MMF krediti.
        </p>
      </header>

      <div className="un-timeline-filters" role="tablist">
        {UN_TIMELINE_FILTERS.map((filter) => (
          <button
            key={filter.key}
            type="button"
            role="tab"
            aria-selected={filterKey === filter.key}
            className={`un-timeline-filter${filterKey === filter.key ? ' active' : ''}`}
            onClick={() => setFilterKey(filter.key)}
          >
            {filter.label} <span className="un-timeline-count">{filterUnTimeline(allEvents, filter.key).length}</span>
          </button>
        ))}
      </div>

      {events.length > 0 ? (
        <ul className="un-timeline">
          {events.map((event) => (
            <li key={event.id} className={`un-timeline-item ${event.tone}`}>
              <span className="un-timeline-date">{formatUnInGameDate(event.year, event.month)}</span>
              <span className={`un-timeline-badge ${event.tone}`}>{event.label}</span>
              <strong>{event.title}</strong>
              {event.detail ? <span className="un-timeline-label">{event.detail}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">Jos nema zabelezenih dogadjaja.</p>
      )}
    </section>
  );
}

export default UnTimeline;
