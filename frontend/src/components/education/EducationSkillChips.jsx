// Brzi filter po vestini (inzenjeri) ili profilu (univerziteti) sa ikonicom i brojem (REQ-SW-258).
// items: [{ key, label, icon, count, title? }]; klik na aktivnu stavku vraca "Sve".
function EducationSkillChips({ items, value, totalCount, allLabel = 'Sve', ariaLabel, onChange }) {
  return (
    <div className="education-chips" role="group" aria-label={ariaLabel}>
      <button type="button" className={`education-chip ${value ? '' : 'active'}`} aria-pressed={!value} onClick={() => onChange('')}>
        <span>{allLabel}</span>
        <span className="education-chip-count">{totalCount}</span>
      </button>
      {items.map((item) => {
        const isActive = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            className={`education-chip skill-${item.key} ${isActive ? 'active' : ''}`}
            aria-pressed={isActive}
            disabled={item.count === 0 && !isActive}
            title={item.title}
            onClick={() => onChange(isActive ? '' : item.key)}
          >
            <span className="education-chip-icon" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
            <span className="education-chip-count">{item.count}</span>
          </button>
        );
      })}
    </div>
  );
}

function EducationViewToggle({ view, onChange }) {
  return (
    <div className="education-view-toggle" role="group" aria-label="Prikaz">
      <button type="button" className={view === 'table' ? 'active' : ''} aria-pressed={view === 'table'} onClick={() => onChange('table')}>Tabela</button>
      <button type="button" className={view === 'cards' ? 'active' : ''} aria-pressed={view === 'cards'} onClick={() => onChange('cards')}>Kartice</button>
    </div>
  );
}

export { EducationViewToggle };
export default EducationSkillChips;
