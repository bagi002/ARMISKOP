import { buildReadinessRows } from '../../utils/turnControlUi';
import HudPopover from './HudPopover';

// "Spremni 2 od 4" kao status odvojen od dugmeta (REQ-SW-953); spisak pokazuje ko jos igra (REQ-SW-577).
function ReadinessSummary({ summary, players, playerId }) {
  if (!summary) return null;
  return (
    <>
      <span className="visually-hidden" role="status">{summary}</span>
      <HudPopover className="gs-ready-summary" title="Spremnost za potez" align="end" trigger={<span>{summary}</span>}>
        {() => (
          <ul className="gs-popover-list">
            {buildReadinessRows(players, playerId).map((row) => (
              <li key={row.id} className="gs-ready-row">
                <span className="gs-player-dot" style={{ background: row.color ?? 'var(--ui-muted)' }} aria-hidden="true" />
                <span className="gs-popover-name">{row.name}{row.isMe ? ' (ti)' : ''}</span>
                <span className={`gs-popover-value${row.isReady ? ' is-ready' : ''}`}>{row.status}</span>
              </li>
            ))}
          </ul>
        )}
      </HudPopover>
    </>
  );
}

export default ReadinessSummary;
