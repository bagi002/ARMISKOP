import { SORT_OPTIONS, STATUS_FILTERS } from '../../utils/engineerFilters';
import { skillMeta } from '../../utils/educationUi';
import { stateFilterLabel } from '../../utils/stateFilterUi';
import EducationSkillChips, { EducationViewToggle } from './EducationSkillChips';
import EngineerPerkSelect from '../government/EngineerPerkSelect';

// Filteri imenika inzenjera: vestine sa brojem, pretraga, drzava, perk, status, sortiranje i prikaz (REQ-SW-258, REQ-SW-308).
function EngineerFiltersBar({ filters, skills, bySkill, states, perks = [], query, onQueryChange, onChange, shownCount, totalCount }) {
  const skillItems = skills.map((skill) => ({
    key: skill.key,
    label: skill.label,
    icon: skillMeta(skill.key).icon,
    count: bySkill[skill.key] ?? 0,
    title: `${skill.label}: ${skill.effect}`
  }));

  return (
    <div className="education-filters">
      <EducationSkillChips items={skillItems} value={filters.skill} totalCount={totalCount} allLabel="Sve vestine"
        ariaLabel="Inzenjeri po vestini" onChange={(skill) => onChange('skill', skill)} />
      <div className="education-toolbar">
        <input
          type="search"
          className="education-search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Trazi ime, fabriku, grad ili univerzitet"
          aria-label="Pretraga inzenjera"
        />
        <select value={filters.stateId} aria-label="Filter po drzavi" onChange={(event) => onChange('state', event.target.value)}>
          <option value="">Sve drzave</option>
          {states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
        </select>
        <EngineerPerkSelect perks={perks} value={filters.perk} onChange={(perk) => onChange('perk', perk)} />
        <select value={filters.status} aria-label="Status" onChange={(event) => onChange('status', event.target.value)}>
          {STATUS_FILTERS.map((option) => <option key={option.value || 'all'} value={option.value}>{option.value ? option.label : 'Svi statusi'}</option>)}
        </select>
        <select value={filters.sort} aria-label="Sortiranje" onChange={(event) => onChange('sort', event.target.value === 'level' ? '' : event.target.value)}>
          {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <span className="education-count">{shownCount === totalCount ? totalCount : `${shownCount} / ${totalCount}`}</span>
        <EducationViewToggle view={filters.view} onChange={(view) => onChange('view', view === 'cards' ? 'cards' : '')} />
      </div>
    </div>
  );
}

export default EngineerFiltersBar;
