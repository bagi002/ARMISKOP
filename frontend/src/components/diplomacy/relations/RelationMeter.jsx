// Traka odnosa od -100 do 100, puni se od sredine. U redu je dekorativna (broj stoji uz nju).
function RelationMeter({ value, label = null }) {
  const semantics = label
    ? { role: 'meter', 'aria-label': label, 'aria-valuemin': -100, 'aria-valuemax': 100, 'aria-valuenow': value }
    : { 'aria-hidden': true };
  return (
    <span className={`rel-meter ${value < 0 ? 'is-negative' : 'is-positive'}`} {...semantics}>
      <i style={{ width: `${Math.abs(value) / 2}%`, [value < 0 ? 'right' : 'left']: '50%' }} />
    </span>
  );
}

export default RelationMeter;
