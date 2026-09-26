// Izbor serija (drzava ili vojski) koje se prikazuju na grafikonu.
function StatisticsSeriesPicker({ items, selectedIds, onChange }) {
  const toggle = (id) => onChange(selectedIds.includes(id) ? selectedIds.filter((value) => value !== id) : [...selectedIds, id]);
  return (
    <div className="stats-picker">
      <div className="stats-picker-actions">
        <button type="button" className="button ghost" onClick={() => onChange(items.map((item) => item.id))}>Sve</button>
        <button type="button" className="button ghost" onClick={() => onChange([])}>Nijedna</button>
      </div>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`stats-chip ${selectedIds.includes(item.id) ? 'active' : ''}`}
          onClick={() => toggle(item.id)}
          title={item.hint}
        >
          <i style={{ background: item.color }} />
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default StatisticsSeriesPicker;
