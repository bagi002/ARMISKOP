import { useMemo, useState } from 'react';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { UN_TIMELINE_FILTERS, buildUnTimeline, filterUnTimeline, groupUnTimelineByYear } from '../utils/unTimelineUi';

// Hronologija UN kao vertikalna vremenska linija po godinama (REQ-SW-208); limit ogranicava prikaz (npr. Pregled).
function UnTimeline({ unOrganization, limit = 0, showFilters = true }) {
  const [filterKey, setFilterKey] = useState('all');
  const allEvents = useMemo(() => buildUnTimeline(unOrganization), [unOrganization]);
  const filteredEvents = filterUnTimeline(allEvents, filterKey);
  const events = limit > 0 ? filteredEvents.slice(0, limit) : filteredEvents;

  return (
    <div className="un-timeline-wrap">
      {showFilters ? (
        <div className="un-chip-group" role="tablist" aria-label="Filter hronologije">
          {UN_TIMELINE_FILTERS.map((filter) => (
            <button key={filter.key} type="button" role="tab" aria-selected={filterKey === filter.key}
              className={`un-chip${filterKey === filter.key ? ' is-active' : ''}`} onClick={() => setFilterKey(filter.key)}>
              {filter.label} <span>{filterUnTimeline(allEvents, filter.key).length}</span>
            </button>
          ))}
        </div>
      ) : null}

      {events.length > 0 ? (
        <div className="un-timeline">
          {groupUnTimelineByYear(events).map((group) => (
            <section key={group.yearKey} className="un-timeline-year">
              <h4>{group.label}</h4>
              <ol>
                {group.events.map((event) => (
                  <li key={event.id} className={`un-timeline-item tone-${event.tone}`}>
                    <span className="un-timeline-dot" aria-hidden="true" />
                    <div className="un-timeline-body">
                      <span className="un-timeline-meta">
                        <span className={`un-timeline-badge tone-${event.tone}`}>{event.label}</span>
                        <time>{formatUnInGameDate(event.year, event.month)}</time>
                      </span>
                      <strong>{event.title}</strong>
                      {event.detail ? <p>{event.detail}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      ) : (
        <div className="un-empty-state">
          <strong>Jos nema dogadjaja</strong>
          <p className="muted-text">Prijemi, rezolucije i MMF krediti pojavljuju se ovde hronoloski.</p>
        </div>
      )}
    </div>
  );
}

export default UnTimeline;
