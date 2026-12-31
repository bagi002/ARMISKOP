import { UNIVERSITY_SKILL_WEIGHT_MAX } from '../../../../shared/education/index.js';

const place = (value) => (value / UNIVERSITY_SKILL_WEIGHT_MAX) * 100;

// Klizač na cijeloj skali 0-10 sa dozvoljenim opsegom i oznakom druge vrijednosti (REQ-SW-1513): uz smjernicu KF
// oznaka je stvarno usmjerenje, a uz stvarno usmjerenje republike oznaka je smjernica.
function SkillWeightTrack({ value, row, isGuideline, label, disabled, onChange }) {
  const marker = isGuideline ? row?.actual : row?.goal;
  return (
    <span className={`skill-track ${row ? 'has-range' : ''} ${isGuideline ? 'is-guideline' : ''}`}>
      {row ? (
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
          <rect className="skill-track-range" x={place(row.min)} width={place(row.max - row.min)} height="10" />
        </svg>
      ) : null}
      <input type="range" min={0} max={UNIVERSITY_SKILL_WEIGHT_MAX} step="1" value={value} disabled={disabled} aria-label={label}
        aria-valuetext={row ? `${value}, dozvoljeni opseg ${row.min} do ${row.max}` : undefined}
        onChange={(event) => onChange(Number(event.target.value))} />
      {marker === null || marker === undefined ? null : (
        <svg className="skill-track-marks" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
          <line className={isGuideline ? 'is-actual' : 'is-goal'} x1={place(marker)} x2={place(marker)} y1="0" y2="10" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </span>
  );
}

export default SkillWeightTrack;
