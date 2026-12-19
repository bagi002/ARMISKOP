import { useMemo, useState } from 'react';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { UN_TIMELINE_FILTERS, buildUnTimeline, filterUnTimeline, groupUnTimelineByYear } from '../utils/unTimelineUi';
import { GameTabs } from './ui';

// Hronologija UN kao vertikalna vremenska linija po godinama (REQ-SW-208); limit ogranicava prikaz (npr. Pregled).
function UnTimeline({ unOrganization, limit = 0, showFilters = true }) {
  const [filterKey, setFilterKey] = useState('all');
  const allEvents = useMemo(() => buildUnTimeline(unOrganization), [unOrganization]);
  const filteredEvents = filterUnTimeline(allEvents, filterKey);
  const events = limit > 0 ? filteredEvents.slice(0, limit) : filteredEvents;

  return (
    <div className="un-timeline-wrap">
      {showFilters ? (
        <GameTabs asFilter label="Filter hronologije" activeKey={filterKey} onChange={setFilterKey}
          tabs={UN_TIMELINE_FILTERS.map((filter) => ({ ...filter, badge: filterUnTimeline(allEvents, filter.key).length }))} />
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
          <p className="ui-muted">Prijemi, rezolucije i MMF krediti pojavljuju se ovde hronoloski.</p>
        </div>
      )}
    </div>
  );
}

export default UnTimeline;
