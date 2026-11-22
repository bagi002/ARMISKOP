import { formatFillPercent, resolveFillTone } from '../../utils/armyNodeFormationUi';

// SVG geometrija cuva dinamicku traku bez inline CSS-a.
function ArmyFillBar({ ratio, label = 'Popuna', showLabel = true, className = '' }) {
  const known = ratio !== null && ratio !== undefined && Number.isFinite(Number(ratio));
  const percent = known ? Math.max(0, Math.min(100, Number(ratio) * 100)) : 0;
  return <span className={`army-fill-bar ${resolveFillTone(ratio)} ${className}`}>
    {showLabel ? <span>{label} <strong>{known ? formatFillPercent(ratio) : '—'}</strong></span> : null}
    <svg viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={`${label}: ${known ? formatFillPercent(ratio) : 'nema podataka'}`}>
      <rect className="army-fill-track" width="100" height="6" rx="2" />
      <rect className="army-fill-value" width={percent} height="6" rx="2" />
    </svg>
  </span>;
}

export default ArmyFillBar;
