import { useEffect, useRef } from 'react';

// Spisak biblioteke i kataloga (REQ-SW-960): klik bira stavku, Enter ili dvoklik je otvara; strelice i Esc
// su u useMenuKeyboard. Izabrana stavka drži fokus, pa tastatura i miš dijele isti izbor.
function LibraryList({ items, selectedIndex, onSelect, onActivate, label, renderItem }) {
  const refs = useRef([]);

  useEffect(() => {
    refs.current[selectedIndex]?.focus({ preventScroll: false });
  }, [selectedIndex, items]);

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
