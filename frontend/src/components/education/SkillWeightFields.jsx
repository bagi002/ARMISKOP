import { ENGINEER_SKILLS, defaultSkillWeights, resolveSkillShares } from '../../../../shared/education/index.js';
import { formatShare, skillMeta } from '../../utils/educationUi';
import { fitToGuidance, resolveGuidanceRows } from '../../utils/universityControlUi';
import { SegmentFillBar } from '../ui';
import SkillWeightTrack from './SkillWeightTrack';

const PRESETS = [
  { key: 'general', label: 'Ravnomjerno' },
  ...ENGINEER_SKILLS.map((skill) => ({ key: skill.key, label: skill.label, icon: skillMeta(skill.key).icon }))
];

const sameWeights = (left, right) => ENGINEER_SKILLS.every((skill) => left[skill.key] === right[skill.key]);
const totalWeight = (weights) => ENGINEER_SKILLS.reduce((sum, skill) => sum + (weights[skill.key] ?? 0), 0);
const sharesOf = (weights) => (weights && totalWeight(weights) > 0 ? resolveSkillShares(weights) : null);

function ShareBar({ shares, label }) {
  return (
    <SegmentFillBar className="university-skill-bar tall" label={label}
      segments={ENGINEER_SKILLS.map((skill) => ({ key: skill.key, className: `skill-${skill.key}`, width: (shares?.[skill.key] ?? 0) * 100 }))} />
  );
}

// Smjernica i stvarno usmjerenje jedno ispod drugog, da se razlika vidi bez čitanja brojeva.
function GuidanceBars({ goal, actual }) {
  return (
    <dl className="university-guidance-bars">
      <div className="is-goal"><dt>Smjernica KF</dt><dd><ShareBar shares={sharesOf(goal)} label="Udio vještina po smjernici KF" /></dd></div>
      <div><dt>Stvarno</dt><dd>{actual ? <ShareBar shares={sharesOf(actual)} label="Stvarni udio vještina diplomaca" /> : <small>različito po univerzitetima</small>}</dd></div>
    </dl>
  );
}

function WeightValue({ value, shares, skill, className }) {
  return (
    <span className={`university-focus-value ${className}`}>
      <strong>{value ?? '—'}</strong>
      <small>{shares ? formatShare(shares[skill], 0) : ''}</small>
    </span>
  );
}

function GuidanceHead({ isGuideline, disabled }) {
  return (
    <div className="university-guidance-head">
      <span className="university-guidance-legend">
        <span className="is-goal">Smjernica KF</span>
        <span className="is-actual">Stvarno</span>
        <span className="is-range">Dozvoljeni opseg republike</span>
        {disabled ? null : <small>{isGuideline ? 'Pomjeraš smjernicu.' : 'Pomjeraš stvarno usmjerenje, u opsegu.'}</small>}
      </span>
      <span className="is-goal">Smjernica</span>
      <span>Stvarno</span>
      <span>Opseg</span>
    </div>
  );
}

// Težine vještina sa udjelom diplomaca uživo, za jedan univerzitet i za više njih (REQ-SW-260, REQ-SW-1479).
// guidance: republika pod smjernicama KF (REQ-SW-814) mijenja stvarno usmjerenje i ostaje u opsegu smjernice.
// guideline: KF mijenja smjernicu za članicu; `actual` je stvarno usmjerenje (null = nije isto kod svih) (REQ-SW-1513).
function SkillWeightFields({ weights, disabled = false, guidance = null, guideline = null, onChange }) {
  const isGuideline = Boolean(guideline);
  const rows = resolveGuidanceRows({ weights, guidance, guideline });
  const goal = isGuideline ? weights : guidance?.target;
  const actual = isGuideline ? guideline.actual : weights;
  const goalShares = rows ? sharesOf(goal) : null;
  const actualShares = sharesOf(actual);
  const change = (next) => onChange(isGuideline ? next : fitToGuidance(next, guidance));
  return (
    <>
      {rows ? <GuidanceBars goal={goal} actual={actual} /> : <ShareBar shares={actualShares} label="Udio vještina diplomaca" />}
      <div className="university-focus-presets" role="group" aria-label={isGuideline ? 'Gotove smjernice' : 'Brza usmjerenja'}>
        {PRESETS.map((preset) => {
          const next = isGuideline ? defaultSkillWeights(preset.key) : fitToGuidance(defaultSkillWeights(preset.key), guidance);
          return (
            <button key={preset.key} type="button" className={`education-chip skill-${preset.key} ${sameWeights(weights, next) ? 'active' : ''}`}
              disabled={disabled} onClick={() => change(next)}
              title={preset.key === 'general' ? 'Sve vještine podjednako' : `Forsiraj ${preset.label.toLowerCase()} (50% diplomaca)`}>
              {preset.icon ? <span className="education-chip-icon" aria-hidden="true">{preset.icon}</span> : null}
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
      {rows ? <GuidanceHead isGuideline={isGuideline} disabled={disabled} /> : null}
      <ul className={`university-focus-rows ${rows ? 'has-guidance' : ''}`}>
        {ENGINEER_SKILLS.map(({ key, label, effect }) => {
          const row = rows?.[key];
          return (
            <li key={key} className={`skill-${key}`}>
              <span className="university-focus-skill" title={effect}><span aria-hidden="true">{skillMeta(key).icon}</span> {label}</span>
              <SkillWeightTrack value={weights[key] ?? 0} row={row} isGuideline={isGuideline} disabled={disabled}
                label={`${isGuideline ? 'Smjernica' : 'Težina'}: ${label}`} onChange={(value) => change({ ...weights, [key]: value })} />
              {row ? (
                <>
                  <WeightValue className="is-goal" value={row.goal} shares={goalShares} skill={key} />
                  <WeightValue className="is-actual" value={row.actual} shares={actualShares} skill={key} />
                  <span className="university-focus-range">{row.min}–{row.max}</span>
                </>
              ) : (
                <>
                  <span className="university-focus-weight">{weights[key] ?? 0}</span>
                  <strong className="university-focus-share">{formatShare(actualShares?.[key] ?? 0, 0)}</strong>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {totalWeight(weights) === 0 ? <p className="so-note is-error">Bar jedna vještina mora imati težinu veću od nule.</p> : null}
    </>
  );
}

export { sameWeights, totalWeight };
export default SkillWeightFields;
