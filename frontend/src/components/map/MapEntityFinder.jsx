import { useEffect, useRef, useState } from 'react';
import { describeFinderResult, moveFinderIndex } from '../../utils/mapEntityList';
import { EmptyState } from '../ui';

// Tastaturna lista i pretraga drzava i gradova na mapi (REQ-SW-586): isti izbor kao klik misem.
// Strelice se krecu kroz listu, Enter bira, Esc zatvara pretragu i vraca fokus na dugme "Pronadji".
function MapEntityFinder({ finder }) {
  const { query, setQuery, result, close, pick } = finder;
  const [active, setActive] = useState(-1);
  const inputRef = useRef(null);
  const itemRefs = useRef([]);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setActive(-1); }, [query]);
  useEffect(() => { if (active >= 0) itemRefs.current[active]?.focus(); else if (active === -1) inputRef.current?.focus(); }, [active]);

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    if ((event.key === 'Home' || event.key === 'End') && event.target === inputRef.current) return;
    event.preventDefault();
    setActive((index) => moveFinderIndex(index, event.key, result.items.length));
  };

  return (
    <section className="map-float-panel map-entity-finder ui-panel is-chamfered" aria-label="Pretraga drzava i gradova na mapi" onKeyDown={onKeyDown}>
      <header className="map-float-head">
        <label className="ui-eyebrow" htmlFor="map-entity-search">Pronadji na mapi</label>
        <button type="button" className="ui-modal-close" onClick={close} aria-label="Zatvori pretragu">ESC</button>
      </header>
      <input
        id="map-entity-search" ref={inputRef} type="search" className="map-entity-search" value={query} autoComplete="off"
        placeholder="Naziv drzave ili grada" onChange={(event) => setQuery(event.target.value)}
        aria-describedby="map-entity-status"
        onKeyDown={(event) => { if (event.key === 'Enter' && result.items[0]) { event.preventDefault(); pick(result.items[0]); } }}
      />
      <p id="map-entity-status" className="map-float-note" role="status" aria-live="polite">
        {describeFinderResult({ shown: result.items.length, total: result.total })}
      </p>
      {result.items.length ? (
        <ul className="map-entity-list" aria-label="Rezultati pretrage">
          {result.items.map((option, index) => (
            <li key={option.id}>
              <button type="button" ref={(node) => { itemRefs.current[index] = node; }} onClick={() => pick(option)} tabIndex={active === index ? 0 : -1}>
                <span>{option.label}</span><small>{option.detail}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nema rezultata" message="Nijedna vidljiva drzava ili grad ne odgovara pretrazi." />}
    </section>
  );
}

export default MapEntityFinder;
