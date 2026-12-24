import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSearchIndex } from '../../hooks/useQuickSearch';
import { describeResults, searchEntries } from '../../utils/quickSearch/quickSearchMatch';
import { scrollToElement } from '../../utils/scrollToElement';
import { CONTENT_ID } from '../../utils/turnFocusUi';
import { GameModal } from '../ui';

const TURN_BUTTON = '.gs-turn-button';

// Prije upisa: posljednja mjesta, pa ekrani, da pretraga nikad nije prazna.
function idleGroups(recent, entries) {
  const shown = new Set(recent);
  return [
    { key: 'recent', label: 'Posljednje otvoreno', items: recent, total: recent.length },
    { key: 'screens', label: 'Ekrani', items: entries.filter((entry) => entry.group === 'screens' && !shown.has(entry)), total: 0 }
  ].filter((group) => group.items.length);
}

function moveIndex(index, key, count) {
  if (!count) return -1;
  if (key === 'ArrowDown') return (index + 1) % count;
  return index <= 0 ? count - 1 : index - 1;
}

function ResultGroup({ group, offset, active, listId, onPick, onHover }) {
  return (
    <div role="group" aria-labelledby={`${listId}-${group.key}`}>
      <h3 id={`${listId}-${group.key}`} role="presentation">{group.label}</h3>
      {group.items.map((entry, index) => {
        const position = offset + index;
        return (
          <div key={entry.key} id={`${listId}-${position}`} role="option" aria-selected={position === active} className="qs-option"
            onMouseMove={() => onHover(position)} onMouseDown={(event) => event.preventDefault()} onClick={() => onPick(entry)}>
            <strong>{entry.label}</strong>{entry.detail ? <span>{entry.detail}</span> : null}
          </div>
        );
      })}
    </div>
  );
}

function QuickSearchDialog({ simulationId, simulation, activeStateId, isPlay, onClose, onPause }) {
  const navigate = useNavigate();
  const listId = useId();
  const listRef = useRef(null);
  const afterClose = useRef(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const { entries, recent, isLoading, failed } = useSearchIndex({ simulationId, simulation, activeStateId, isPlay });
  const isIdle = !query.trim();
  const groups = useMemo(() => (isIdle ? idleGroups(recent, entries) : searchEntries(entries, query)), [entries, isIdle, query, recent]);
  const items = groups.flatMap((group) => group.items);
  const current = Math.min(active, items.length - 1);

  useEffect(() => {
    scrollToElement(listRef.current?.querySelector?.('[aria-selected="true"]'), { block: 'nearest' });
  }, [current, groups]);
  // Prozor pri zatvaranju vraća fokus otvaraču; izabrana radnja ga zato pomjera tek poslije toga.
  useEffect(() => () => {
    const run = afterClose.current;
    if (run) setTimeout(run, 0);
  }, []);

  const pick = (entry) => {
    if (entry.action === 'end-turn') afterClose.current = () => document.querySelector(TURN_BUTTON)?.focus();
    else if (entry.action) afterClose.current = () => onPause(entry.action);
    else afterClose.current = () => document.getElementById(CONTENT_ID)?.focus({ preventScroll: true });
    onClose();
    if (entry.to) navigate(entry.to);
  };
  const onKeyDown = (event) => {
    if (event.nativeEvent?.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(moveIndex(current, event.key, items.length));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat && items[current]) pick(items[current]);
    }
  };
  let offset = 0;
  const status = isLoading && !items.length ? 'Učitavanje…' : describeResults(groups, query);

  return (
    <GameModal isOpen onClose={onClose} className="quick-search" title="Pretraga partije">
      <input data-autofocus="" type="text" role="combobox" className="qs-input" aria-label="Pretraži partiju" aria-expanded={items.length > 0} aria-controls={listId}
        aria-autocomplete="list" aria-activedescendant={items.length ? `${listId}-${current}` : undefined} autoComplete="off" spellCheck={false}
        placeholder="Država, grad, vojska, fabrika, ekran ili radnja" value={query} onKeyDown={onKeyDown}
        onChange={(event) => { setQuery(event.target.value); setActive(0); }} />
      <p className="qs-status" role="status">{status}{failed ? ' Dio podataka nije učitan; otvori pretragu ponovo.' : ''}</p>
      <div ref={listRef} id={listId} role="listbox" aria-label="Rezultati" className="qs-results">
        {groups.map((group) => {
          const start = offset;
          offset += group.items.length;
          return <ResultGroup key={group.key} group={group} offset={start} active={current} listId={listId} onPick={pick} onHover={setActive} />;
        })}
      </div>
      <p className="qs-help"><kbd>↑</kbd> <kbd>↓</kbd> izbor · <kbd>Enter</kbd> otvori · <kbd>Esc</kbd> zatvori</p>
    </GameModal>
  );
}

// Brza pretraga cijele igre (REQ-SW-1440, Issue #891). Radnja samo otvara ekran ili dugme; potez i novac ostaju na uobičajenom koraku.
function QuickSearch({ isOpen, ...props }) {
  return isOpen ? <QuickSearchDialog {...props} /> : null;
}

export default QuickSearch;
