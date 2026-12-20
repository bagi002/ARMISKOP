import { useEffect, useRef } from 'react';

// Spisak biblioteke i kataloga (REQ-SW-960): klik bira stavku, Enter ili dvoklik je otvara; strelice i Esc
// su u useMenuKeyboard. Izabrana stavka drži fokus, pa tastatura i miš dijele isti izbor.
// `isPaused` (REQ-SW-1186): dok je otvorena potvrda, fokus ostaje u njoj; poslije zatvaranja red ga dobija samo ako su
// se izbor ili stavke promijenili (brisanje), inače ga prozor vraća pokretaču.
function LibraryList({ items, selectedIndex, onSelect, onActivate, label, renderItem, isPaused = false, preserveTypingFocus = false }) {
  const refs = useRef([]);
  const focused = useRef({ index: -1, items: null });
  useEffect(() => {
    if (isPaused || (focused.current.index === selectedIndex && focused.current.items === items)) return;
    focused.current = { index: selectedIndex, items };
    if (preserveTypingFocus && document.activeElement?.tagName === 'INPUT') return;
    refs.current[selectedIndex]?.focus({ preventScroll: false });
  }, [selectedIndex, items, isPaused, preserveTypingFocus]);

  return (
    <ul className="mm-library-list" aria-label={label}>
      {items.map((item, index) => {
        const isSelected = index === selectedIndex;
        return (
          <li key={item.key}>
            <button type="button" ref={(element) => { refs.current[index] = element; }}
              className={`mm-library-item${isSelected ? ' is-selected' : ''}${item.muted ? ' is-muted' : ''}`}
              aria-current={isSelected || undefined} onClick={() => onSelect(index)} onDoubleClick={() => onActivate(item)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                onActivate(item);
              }}>
              {renderItem(item)}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default LibraryList;
