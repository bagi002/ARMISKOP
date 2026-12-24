import { useEffect, useRef, useState } from 'react';
import { scrollToElement } from '../../utils/scrollToElement';
import { matchesSearch } from '../../utils/searchText';
import MapReadOnlyPreview from '../map/MapReadOnlyPreview';

// Izbor države ili članice u koracima bez platna (REQ-SW-1461): spisak sa pretragom i mala karta. Klik na kartu bira
// istu stavku kao klik u spisku; bez izračunate karte ostaje samo spisak.
function MapEditorStatePicker({ picks, selected, onSelect, factOf, draft, label }) {
  const [query, setQuery] = useState('');
  const listRef = useRef(null);
  useEffect(() => {
    scrollToElement(listRef.current?.querySelector('[aria-pressed="true"]'), { block: 'nearest' });
  }, [selected?.key]);
  const { result, state } = draft.editor;
  const colorOf = (key) => state.colors[key] ?? '#6b7a74';
  const shown = picks.filter((pick) => matchesSearch(query, pick.name, pick.confederationName));
  const pickTerritory = (mapKey) => {
    const pick = picks.find((entry) => entry.kind !== 'confederation' && entry.mapKey === mapKey);
    if (pick) onSelect(pick.key);
  };

  return (
    <section className="ks-plate is-fill ks-me-picker" aria-label={label}>
      <header className="ks-me-plate-head">
        <h3>{label}</h3>
        <input type="search" value={query} placeholder="Pronađi državu" aria-label="Pronađi državu" onChange={(event) => setQuery(event.target.value)} />
      </header>
      <ul ref={listRef} className="ks-me-picks">
        {shown.map((pick) => {
          const fact = factOf(pick);
          return (
            <li key={pick.key}>
              <button type="button" className={`ks-me-pick is-${pick.kind}`} aria-pressed={pick.key === selected?.key} onClick={() => onSelect(pick.key)}>
                <span className="ks-swatch" style={{ '--ks-drzava': colorOf(pick.mapKey) }} aria-hidden="true" />
                <strong title={pick.name}>{pick.name}</strong>
                <small>{pick.kindLabel}</small>
                <span className={`ks-me-pick-fact${fact.isMissing ? ' is-missing' : ''}`}>{fact.text}</span>
              </button>
            </li>
          );
        })}
        {!shown.length ? <li className="ui-muted">{picks.length ? 'Nema države sa tim imenom.' : 'Prvo unesi države u koraku Države.'}</li> : null}
      </ul>
      {result ? (
        <MapReadOnlyPreview result={result} colorOf={colorOf} nameOf={(key) => draft.entries.find((entry) => entry.key === key)?.name ?? ''}
          highlightKey={selected?.mapKeys.length === 1 ? selected.mapKeys[0] : null} onSelect={pickTerritory} className="ks-me-picker-map" />
      ) : null}
    </section>
  );
}

export default MapEditorStatePicker;
