import { GameButton } from './ui';
// Izbor serija (država ili vojski) koje se prikazuju na grafikonu; izabrana serija ima punu boju, ostale samo obris (REQ-SW-1080).
// presets: [{ key, label, ids }] brzi izbori (npr. Top 5 po trenutnom pokazatelju).
function StatisticsSeriesPicker({ items, selectedIds, onChange, label = 'Na grafikonu', presets = [] }) {
  const toggle = (id) => onChange(selectedIds.includes(id) ? selectedIds.filter((value) => value !== id) : [...selectedIds, id]);
  return (
    <div className="stats-picker">
      <div className="stats-picker-head">
        <span className="stats-control-label">{label}</span>
        <span className="ui-muted">{selectedIds.length} od {items.length}</span>
        <div className="stats-picker-actions">
          {presets.map((preset) => (
            <GameButton variant="ghost" key={preset.key} onClick={() => onChange(preset.ids)}>{preset.label}</GameButton>
          ))}
          <GameButton variant="ghost" onClick={() => onChange(items.map((item) => item.id))}>Sve</GameButton>
          <GameButton variant="ghost" onClick={() => onChange([])}>Nijedna</GameButton>
        </div>
      </div>
      <div className="stats-picker-chips">
        {items.map((item) => {
          const isSelected = selectedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`stats-chip ${isSelected ? 'active' : ''}`}
              aria-pressed={isSelected}
              onClick={() => toggle(item.id)}
              title={item.hint}
            >
              <i style={{ borderColor: item.color, background: isSelected ? item.color : 'transparent' }} aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default StatisticsSeriesPicker;
