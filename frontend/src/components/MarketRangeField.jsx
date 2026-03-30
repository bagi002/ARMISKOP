function MarketRangeField({ label, value, onChange, min, max, step = 1 }) {
  const normalizedValue = Number(value);
  const sliderValue = Number.isFinite(normalizedValue) ? normalizedValue : min;

  return (
    <div className="market-range-field">
      <div className="market-range-header">
        <span>{label}</span>
        <strong className="market-range-current">{sliderValue.toLocaleString('sr-RS')}</strong>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={sliderValue}
        onChange={(event) => onChange(Number(event.target.value))}
      />

      <div className="market-range-meta">
        <span>{min.toLocaleString('sr-RS')}</span>
        <span>{max.toLocaleString('sr-RS')}</span>
      </div>
    </div>
  );
}

export default MarketRangeField;
