// Rubrike lista ispod zaglavlja; options: [{ key, label, count }].
function ChronicleSectionNav({ options, activeKey, onChange }) {
  return (
    <nav className="paper-sections" aria-label="Rubrike hronike">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          className={`paper-section-link ${option.key === activeKey ? 'active' : ''}`}
          aria-pressed={option.key === activeKey}
          onClick={() => onChange(option.key)}
        >
          {option.label}
          {option.count ? <span className="paper-section-count">{option.count}</span> : null}
        </button>
      ))}
    </nav>
  );
}

export default ChronicleSectionNav;
