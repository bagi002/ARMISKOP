import {
  LOYAL_MAX,
  SEPARATIST_MIN,
  biasPosition,
  describeBias,
  describeDesire,
  desirePosition,
  formatBias
} from '../../utils/memberStanceUi';

// Dva mjeraca stava clanice (REQ-SW-673): KF <-> republika (od sredine) i zelja za nezavisnoscu (zone).
// SVG atributi umjesto inline CSS-a (REQ-SW-630).
function Marker({ x }) {
  return (
    <g className="stance-gauge-marker">
      <rect x={Math.max(0, Math.min(99, x - 0.6))} y="0" width="1.2" height="10" />
    </g>
  );
}

function BiasGauge({ value, compact }) {
  const position = biasPosition(value);
  const info = describeBias(value);
  const left = Math.min(50, position);
  const width = Math.abs(position - 50);
  return (
    <div className={`stance-gauge${compact ? ' is-compact' : ''}`}>
      <div className="stance-gauge-head">
        <span>KF ↔ republika</span>
        <strong className={`tone-text-${info.tone}`}>{formatBias(value)} · {info.label}</strong>
      </div>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" role="img"
        aria-label={`KF prema republici: ${formatBias(value)} (${info.label})`}>
        <rect className="stance-gauge-track" width="100" height="10" />
        <rect className={`stance-gauge-fill tone-fill-${info.tone}`} x={left} y="2" width={width} height="6" />
        <rect className="stance-gauge-axis" x="49.8" y="0" width="0.4" height="10" />
        <Marker x={position} />
      </svg>
      {compact ? null : (
        <div className="stance-gauge-scale is-three"><span>−50 jača republika</span><span>0</span><span>+50 jača KF</span></div>
      )}
    </div>
  );
}

function DesireGauge({ value, compact }) {
  const position = desirePosition(value);
  const info = describeDesire(value);
  return (
    <div className={`stance-gauge${compact ? ' is-compact' : ''}`}>
      <div className="stance-gauge-head">
        <span>Želja za nezavisnošću</span>
        <strong className={`tone-text-${info.tone}`}>{Math.round(position)}% · {info.label}</strong>
      </div>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" role="img"
        aria-label={`Želja za nezavisnošću: ${Math.round(position)}% (${info.label})`}>
        <rect className="stance-zone tone-zone-green" x="0" width={LOYAL_MAX} height="10" />
        <rect className="stance-zone tone-zone-gold" x={LOYAL_MAX} width={SEPARATIST_MIN - LOYAL_MAX} height="10" />
        <rect className="stance-zone tone-zone-red" x={SEPARATIST_MIN} width={100 - SEPARATIST_MIN} height="10" />
        <rect className={`stance-gauge-fill tone-fill-${info.tone}`} x="0" y="3" width={position} height="4" />
        <Marker x={position} />
      </svg>
      {compact ? null : (
        <div className="stance-gauge-scale"><span>0 lojalna</span><span>100 separatizam</span></div>
      )}
    </div>
  );
}

function MemberStanceGauges({ powerBias, independenceDesire, compact = false }) {
  return (
    <div className={`stance-gauges${compact ? ' is-compact' : ''}`}>
      <BiasGauge value={powerBias} compact={compact} />
      <DesireGauge value={independenceDesire} compact={compact} />
    </div>
  );
}

export default MemberStanceGauges;
