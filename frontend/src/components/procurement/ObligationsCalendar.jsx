import { buildObligationTimeline } from '../../utils/procurementTone';
import { formatMoney, formatTurnDate, formatTurnDistance } from '../../utils/procurementUi';
import { GamePanel } from '../ui';

// Kalendar rata po potezima (REQ-SW-180): datum i udaljenost odvojeno, prazni potezi bez trake.
function ObligationsCalendar({ title, obligations, timeline }) {
  if (!obligations?.length) return null;
  const entries = buildObligationTimeline(obligations);

  return (
    <GamePanel className="procurement-calendar" title={title} chamfered={false} aria-label={title}>
      <ol className="procurement-timeline">
        {entries.map((entry) => (
          <li key={entry.turn} className={entry.isEmpty ? 'is-empty' : ''}>
            <div className="procurement-timeline-when">
              <b>{formatTurnDate(entry.turn, timeline)}</b>
              <small>{formatTurnDistance(entry.turn, timeline)}</small>
            </div>
            <div className="procurement-timeline-body">
              <strong>{entry.isEmpty ? '—' : formatMoney(entry.amount)}</strong>
              {entry.isEmpty ? null : (
                <svg className="procurement-timeline-bar" viewBox="0 0 100 6" preserveAspectRatio="none" role="img"
                  aria-label={`${entry.percent}% najveće obaveze`}>
                  <rect className="bar-track" x="0" y="0" width="100" height="6" />
                  <rect className="bar-fill" x="0" y="0" width={entry.percent} height="6" />
                </svg>
              )}
            </div>
          </li>
        ))}
      </ol>
    </GamePanel>
  );
}

export default ObligationsCalendar;
