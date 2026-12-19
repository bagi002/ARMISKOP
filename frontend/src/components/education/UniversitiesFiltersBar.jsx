import { profileIcon, profileLabel } from '../../utils/educationUi';
import { stateFilterLabel } from '../../utils/stateFilterUi';
import { UNIVERSITY_PROFILE_KEYS, UNIVERSITY_SORT_COLUMNS } from '../../utils/universityWorldFilters';
import EducationSkillChips, { EducationViewToggle } from './EducationSkillChips';

// Filteri stranice "Univerziteti": profil sa brojem, pretraga, država, sortiranje i prikaz (REQ-SW-258, REQ-SW-1071).
function UniversitiesFiltersBar({ filters, profileCounts, states, onChange, onSortChange }) {
  const profileItems = UNIVERSITY_PROFILE_KEYS.map((key) => ({
    key,
    label: profileLabel(key),
    icon: profileIcon(key),
    count: profileCounts.counts[key] ?? 0
  }));

  return (
    <div className="education-filters">
      <EducationSkillChips items={profileItems} value={filters.profile} totalCount={profileCounts.total} allLabel="Svi profili"
        ariaLabel="Univerziteti po profilu" onChange={(profile) => onChange('profile', profile)} />
      <div className="education-toolbar">
        <input
          type="search"
          className="education-search"
          value={filters.query}
          onChange={(event) => onChange('q', event.target.value)}
          placeholder="Traži univerzitet, grad ili državu…"
          aria-label="Pretraga univerziteta"
        />
        <select value={filters.stateId} aria-label="Filter po državi" onChange={(event) => onChange('state', event.target.value)}>
          <option value="">Sve države</option>
          {states.map((state) => <option key={state.id} value={String(state.id)}>{stateFilterLabel(state)}</option>)}
        </select>
        <select value={filters.sort} aria-label="Sortiranje" onChange={(event) => onSortChange(event.target.value)}>
          {Object.entries(UNIVERSITY_SORT_COLUMNS).map(([key, column]) => <option key={key} value={key}>Sortiraj: {column.label}</option>)}
        </select>
        <EducationViewToggle view={filters.view} onChange={(view) => onChange('view', view === 'cards' ? 'cards' : '')} />
      </div>
    </div>
  );
}

export default UniversitiesFiltersBar;
