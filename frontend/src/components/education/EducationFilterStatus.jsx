import { Chip, GameButton } from '../ui';

// Vidljivo stanje filtera imenika (REQ-SW-1071): broj prikazanih, aktivni filteri kao oznake i povratak na sve stavke.
function EducationFilterStatus({ countLabel, activeFilters, onClear }) {
  return (
    <div className="education-filter-status">
      <span className="education-count" role="status">{countLabel}</span>
      {activeFilters.length > 0 ? (
        <>
          <ul className="education-active-filters" aria-label="Aktivni filteri">
            {activeFilters.map((filter) => (
              <li key={filter.key}><Chip tone="gold">{filter.label}: {filter.value}</Chip></li>
            ))}
          </ul>
          <GameButton variant="ghost" size="small" onClick={onClear}>Poništi filtere</GameButton>
        </>
      ) : <span className="education-filter-none">Bez filtera</span>}
    </div>
  );
}

export default EducationFilterStatus;
