import { ENGINEER_SKILLS, UNIVERSITY_SKILL_WEIGHT_MAX, defaultSkillWeights, resolveSkillShares } from '../../../../shared/education/index.js';
import { formatShare, skillMeta } from '../../utils/educationUi';
import { fitToGuidance, resolveGuidanceBounds } from '../../utils/universityControlUi';
import { SegmentFillBar } from '../ui';

const PRESETS = [
  { key: 'general', label: 'Ravnomjerno' },
  ...ENGINEER_SKILLS.map((skill) => ({ key: skill.key, label: skill.label, icon: skillMeta(skill.key).icon }))
];

const sameWeights = (left, right) => ENGINEER_SKILLS.every((skill) => left[skill.key] === right[skill.key]);
const totalWeight = (weights) => ENGINEER_SKILLS.reduce((sum, skill) => sum + (weights[skill.key] ?? 0), 0);

// Težine vještina sa udjelom diplomaca uživo, za jedan univerzitet i za više njih (REQ-SW-260, REQ-SW-1479).
// guidance: smjernice KF (REQ-SW-814) — klizači i brza usmjerenja ostaju u opsegu cilj ± odstupanje.
// reference: važeća smjernica koju konfederacija samo vidi uz svaku vještinu, bez ograničenja klizača (REQ-SW-1505).
function SkillWeightFields({ weights, disabled = false, guidance = null, reference = null, onChange }) {
  const bounds = resolveGuidanceBounds(guidance, UNIVERSITY_SKILL_WEIGHT_MAX);
  const shown = bounds ?? resolveGuidanceBounds(reference, UNIVERSITY_SKILL_WEIGHT_MAX);
  const total = totalWeight(weights);
  const shares = total > 0 ? resolveSkillShares(weights) : Object.fromEntries(ENGINEER_SKILLS.map((skill) => [skill.key, 0]));
  return (
    <>
      <SegmentFillBar className="university-skill-bar tall" label="Udio vještina diplomaca"
        segments={ENGINEER_SKILLS.map((skill) => ({ key: skill.key, className: `skill-${skill.key}`, width: shares[skill.key] * 100 }))} />
      <div className="university-focus-presets" role="group" aria-label="Brza usmjerenja">
        {PRESETS.map((preset) => {
          const next = fitToGuidance(defaultSkillWeights(preset.key), guidance);
          return (
            <button key={preset.key} type="button" className={`education-chip skill-${preset.key} ${sameWeights(weights, next) ? 'active' : ''}`}
              disabled={disabled} onClick={() => onChange(next)}
              title={preset.key === 'general' ? 'Sve vještine podjednako' : `Forsiraj ${preset.label.toLowerCase()} (50% diplomaca)`}>
              {preset.icon ? <span className="education-chip-icon" aria-hidden="true">{preset.icon}</span> : null}
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
      <ul className={`university-focus-rows ${shown ? 'has-guidance' : ''}`}>
        {ENGINEER_SKILLS.map((skill) => (
          <li key={skill.key} className={`skill-${skill.key}`}>
            <span className="university-focus-skill" title={skill.effect}>
              <span aria-hidden="true">{skillMeta(skill.key).icon}</span> {skill.label}
            </span>
            <input type="range" min={bounds?.[skill.key]?.min ?? 0} max={bounds?.[skill.key]?.max ?? UNIVERSITY_SKILL_WEIGHT_MAX} step="1"
              value={weights[skill.key] ?? 0} disabled={disabled}
              aria-label={`Težina: ${skill.label}`} onChange={(event) => onChange(fitToGuidance({ ...weights, [skill.key]: Number(event.target.value) }, guidance))} />
            <span className="university-focus-weight">{weights[skill.key] ?? 0}</span>
            <strong className="university-focus-share">{formatShare(shares[skill.key], 0)}</strong>
            {shown?.[skill.key] ? (
              <small className="university-focus-guidance" title="Smjernica KF i dozvoljeni opseg">
                KF {shown[skill.key].goal} · {shown[skill.key].min}-{shown[skill.key].max}
              </small>
            ) : null}
          </li>
        ))}
      </ul>
      {total === 0 ? <p className="so-note is-error">Bar jedna vještina mora imati težinu veću od nule.</p> : null}
    </>
  );
}

export { sameWeights, totalWeight };
export default SkillWeightFields;
