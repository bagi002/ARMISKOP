import { RELATION_SORTS } from '../../../utils/relationsUi';

// Pretraga, sortiranje i brzi filteri sa brojem drzava (REQ-SW-680).
function RelationsToolbar({ query, filter, sort, options, onChange }) {
  return (
    <div className="rel-toolbar">
      <div className="rel-toolbar-fields">
        <input type="search" value={query} placeholder="Pretraži države" aria-label="Pretraži države"
          onChange={(event) => onChange({ q: event.target.value })} />
        <select value={sort} aria-label="Sortiraj države" onChange={(event) => onChange({ sort: event.target.value })}>
          {RELATION_SORTS.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
        </select>
      </div>
      <div className="rel-filters" role="group" aria-label="Filter država">
        {options.map((option) => (
          <button key={option.key} type="button" aria-pressed={option.key === filter}
            className={`rel-filter${option.key === 'war' && option.count ? ' is-war' : ''}`}
            onClick={() => onChange({ filter: option.key === 'all' ? null : option.key })}>
            {option.label} <b>{option.count}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

export default RelationsToolbar;
