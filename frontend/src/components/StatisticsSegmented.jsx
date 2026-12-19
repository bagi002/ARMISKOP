// Grupa dugmadi sa jednim aktivnim izborom; options: [{ key, label }].
function StatisticsSegmented({ options, activeKey, onChange, label, className = '' }) {
  return (
    <div className={`stats-segmented ${className}`.trim()} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          className={`stats-segment ${option.key === activeKey ? 'active' : ''}`}
          aria-pressed={option.key === activeKey}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default StatisticsSegmented;
