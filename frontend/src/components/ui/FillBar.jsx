// SVG traka bez inline CSS-a (REQ-SW-630); width je SVG atribut, ton preko klase.
function FillBar({ ratio = 0, className = '', label = 'Napredak', tone = '' }) {
  const known = ratio !== null && ratio !== undefined && Number.isFinite(Number(ratio));
  const percent = known ? Math.max(0, Math.min(100, Number(ratio) * 100)) : 0;
  return (
    <span className={`ui-fill-bar ${tone} ${className}`.trim()}>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={`${label}: ${known ? `${Math.round(percent)}%` : 'nema podataka'}`}>
        <rect className="ui-fill-track" width="100" height="6" />
        <rect className="ui-fill-value" width={percent} height="6" />
      </svg>
    </span>
  );
}

export default FillBar;
