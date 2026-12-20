import { useEffect, useRef } from 'react';
import { ARCHIVE_KEYS, moveEditionSelection } from '../../utils/chronicleArchiveUi';
import { editionDateLabel, editionMonthLabel } from '../../utils/chronicleUi';
import { scrollToElement } from '../../utils/scrollToElement';

// Arhiva hronike kao vremenska linija (REQ-SW-591, REQ-SW-631): datum + naslov, aktivno izdanje, strelice.
function ChronicleArchiveList({ editions, selectedTurn, onSelect, desk = false }) {
  const buttons = useRef(new Map());

  useEffect(() => {
    if (desk) scrollToElement(buttons.current.get(selectedTurn), { block: 'nearest', inline: 'nearest' });
  }, [desk, editions, selectedTurn]);

  function handleKeyDown(event) {
    if (!ARCHIVE_KEYS.includes(event.key)) return;
    event.preventDefault();
    const next = moveEditionSelection(editions, selectedTurn, event.key);
    onSelect(next);
    buttons.current.get(next)?.focus({ preventScroll: desk });
  }

  const hasActive = editions.some((entry) => entry.turnNumber === selectedTurn);
  return (
    <ol className="chronicle-timeline" onKeyDown={handleKeyDown}>
      {editions.map((entry) => {
        const isActive = entry.turnNumber === selectedTurn;
        return (
          <li key={entry.turnNumber} className={isActive ? 'is-active' : undefined}>
            <button
              type="button"
              ref={(element) => { if (element) buttons.current.set(entry.turnNumber, element); else buttons.current.delete(entry.turnNumber); }}
              className="chronicle-timeline-item"
              aria-current={isActive ? 'true' : undefined}
              tabIndex={isActive || (!hasActive && entry === editions[0]) ? 0 : -1}
              onClick={() => onSelect(entry.turnNumber)}
            >
              <span className="chronicle-timeline-when">
                <b>{desk ? editionMonthLabel(entry) : editionDateLabel(entry)}</b>
                <small>potez {entry.turnNumber}</small>
                {desk && isActive ? <small className="ks-chronicle-current">Otvoreno</small> : null}
              </span>
              <span className="chronicle-timeline-body">
                <strong>{entry.headline}</strong>
                {entry.matchingTitles.map((title) => <small key={title} className="chronicle-match">{title}</small>)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export default ChronicleArchiveList;
