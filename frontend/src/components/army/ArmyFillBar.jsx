import { formatFillWithShortage, resolveFillTone } from '../../utils/armyNodeFormationUi';

// SVG geometrija cuva dinamicku traku bez inline CSS-a.
function ArmyFillBar({ ratio, missing = 0, label = 'Popuna', showLabel = true, className = '' }) {
  const known = ratio !== null && ratio !== undefined && Number.isFinite(Number(ratio));
  const percent = known ? Math.max(0, Math.min(100, Number(ratio) * 100)) : 0;
  return <span className={`army-fill-bar ${resolveFillTone(ratio)} ${className}`}>
    {showLabel ? <span>{label} <strong>{known ? formatFillWithShortage(ratio, missing) : '—'}</strong></span> : null}
    <svg viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={`${label}: ${known ? formatFillWithShortage(ratio, missing) : 'nema podataka'}`}>
      <rect className="army-fill-track" width="100" height="6" rx="2" />
      <rect className="army-fill-value" width={percent} height="6" rx="2" />
    </svg>
  </span>;
}

export default ArmyFillBar;
