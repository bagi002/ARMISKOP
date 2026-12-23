import useSlidingValue from '../../hooks/useSlidingValue';

// SVG traka bez inline CSS-a (REQ-SW-630); width je SVG atribut, ton preko klase.
// motionKey (REQ-SW-1414) pamti popunu preko poteza, pa traka klizi od stare vrijednosti i kad se ekran ponovo montira.
function FillBar({ ratio = 0, className = '', label = 'Napredak', tone = '', motionKey }) {
  const known = ratio !== null && ratio !== undefined && Number.isFinite(Number(ratio));
  const percent = known ? Math.max(0, Math.min(100, Number(ratio) * 100)) : 0;
  const width = useSlidingValue(percent, motionKey && `traka:${motionKey}`);
  return (
    <span className={`ui-fill-bar ${tone} ${className}`.trim()}>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={`${label}: ${known ? `${Math.round(percent)}%` : 'nema podataka'}`}>
        <rect className="ui-fill-track" width="100" height="6" />
        <rect className="ui-fill-value" width={width} height="6" />
      </svg>
    </span>
  );
}

export default FillBar;
