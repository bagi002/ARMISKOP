import { CHRONICLE_CATEGORIES } from '../../utils/chronicleUi';
import { stateFilterLabel } from '../../utils/stateFilterUi';

const ARCHIVE_CATEGORIES = [
  ...CHRONICLE_CATEGORIES.filter((category) => category.key !== 'politics'),
  { key: 'politics', label: 'Politika' },
  { key: 'un', label: 'UN' }
];

// Pretraga arhive: tekst, kategorija vijesti, država i godina (polja u stilu igre, REQ-SW-591; vrijednosti su u adresi, REQ-SW-1081).
function ChronicleArchiveFilters({ filters, onChange, states, years, searchRef }) {
  const update = (key) => (event) => onChange({ ...filters, [key]: event.target.value });
  return (
    <div className="chronicle-filters">
      <input ref={searchRef} className="dossier-search" type="search" name="q" autoComplete="off" placeholder="Pretraži vijesti…" value={filters.q} onChange={update('q')} aria-label="Pretraga vijesti" />
      <select className="dossier-select" value={filters.category} onChange={update('category')} aria-label="Kategorija">
        <option value="">Sve kategorije</option>
        {ARCHIVE_CATEGORIES.map((category) => <option key={category.key} value={category.key}>{category.label}</option>)}
      </select>
      <select className="dossier-select" value={filters.stateId} onChange={update('stateId')} aria-label="Država">
        <option value="">Sve države</option>
        {states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
      </select>
      <select className="dossier-select" value={filters.year} onChange={update('year')} aria-label="Godina">
        <option value="">Sve godine</option>
        {years.map((year) => <option key={year} value={year}>{year}</option>)}
      </select>
    </div>
  );
}

export default ChronicleArchiveFilters;
