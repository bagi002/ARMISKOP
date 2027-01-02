import { ENGINEER_PROFESSIONS } from '../../../../shared/education/index.js';
import { SORT_OPTIONS, STATUS_FILTERS } from '../../utils/engineerFilters';
import { WORKPLACE_KINDS } from '../../utils/engineerPlaceUi';
import { skillMeta } from '../../utils/educationUi';
import { stateFilterLabel } from '../../utils/stateFilterUi';
import EducationSkillChips, { EducationViewToggle } from './EducationSkillChips';
import EngineerPerkSelect from '../government/EngineerPerkSelect';

// Filteri imenika inženjera: vještine sa brojem, pretraga, država, perk, status, sortiranje i prikaz (REQ-SW-258, REQ-SW-308, REQ-SW-1071).
function EngineerFiltersBar({ filters, skills, bySkill, states, perks = [], totalCount, onChange, onSortChange }) {
  const skillItems = skills.map((skill) => ({
    key: skill.key,
    label: skill.label,
    icon: skillMeta(skill.key).icon,
    count: bySkill[skill.key] ?? 0,
    title: `${skill.label}: ${skill.effect}`
  }));

  return (
    <div className="education-filters">
      <EducationSkillChips items={skillItems} value={filters.skill} totalCount={totalCount} allLabel="Sve vještine"
        ariaLabel="Inženjeri po vještini" onChange={(skill) => onChange('skill', skill)} />
      <div className="education-toolbar">
        <input
          type="search"
          className="education-search"
          value={filters.query}
          onChange={(event) => onChange('q', event.target.value)}
          placeholder="Traži ime, fabriku, grad ili univerzitet…"
          aria-label="Pretraga inženjera"
        />
        <select value={filters.stateId} aria-label="Filter po državi" onChange={(event) => onChange('state', event.target.value)}>
          <option value="">Sve države</option>
          {states.map((state) => <option key={state.id} value={String(state.id)}>{stateFilterLabel(state)}</option>)}
        </select>
        <select value={filters.profession} aria-label="Filter po struci" onChange={(event) => onChange('profession', event.target.value)}>
          <option value="">Sve struke</option>
          {ENGINEER_PROFESSIONS.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
        </select>
        <select value={filters.kind} aria-label="Filter po vrsti mjesta" onChange={(event) => onChange('kind', event.target.value)}>
          <option value="">Sva mjesta</option>
          {WORKPLACE_KINDS.map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
        </select>
        <EngineerPerkSelect perks={perks} value={filters.perk} onChange={(perk) => onChange('perk', perk)} />
        <select value={filters.status} aria-label="Status" onChange={(event) => onChange('status', event.target.value)}>
          {STATUS_FILTERS.map((option) => <option key={option.value || 'all'} value={option.value}>{option.value ? option.label : 'Svi statusi'}</option>)}
        </select>
        <select value={filters.sort} aria-label="Sortiranje" onChange={(event) => onSortChange(event.target.value)}>
          {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>Sortiraj: {option.label}</option>)}
        </select>
        <EducationViewToggle view={filters.view} onChange={(view) => onChange('view', view === 'cards' ? 'cards' : '')} />
      </div>
    </div>
  );
}

export default EngineerFiltersBar;
