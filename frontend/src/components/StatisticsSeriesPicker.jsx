import { GameButton } from './ui';
// Izbor serija (drzava ili vojski) koje se prikazuju na grafikonu.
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
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`stats-chip ${selectedIds.includes(item.id) ? 'active' : ''}`}
            aria-pressed={selectedIds.includes(item.id)}
            onClick={() => toggle(item.id)}
            title={item.hint}
          >
            <i style={{ background: item.color }} />
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default StatisticsSeriesPicker;
