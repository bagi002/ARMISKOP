import { useState } from 'react';
import {
  ENGINEER_SKILLS,
  UNIVERSITY_SKILL_WEIGHT_MAX,
  defaultSkillWeights,
  resolveSkillShares
} from '../../../../shared/education/index.js';
import { formatShare, skillMeta } from '../../utils/educationUi';
import { fitToGuidance, resolveGuidanceBounds } from '../../utils/universityControlUi';
import { GameButton, SegmentFillBar } from '../ui';


const PRESETS = [
  { key: 'general', label: 'Ravnomjerno' },
  ...ENGINEER_SKILLS.map((skill) => ({ key: skill.key, label: skill.label, icon: skillMeta(skill.key).icon }))
];

function sameWeights(left, right) {
  return ENGINEER_SKILLS.every((skill) => left[skill.key] === right[skill.key]);
}

// Usmerenje diplomaca: tezina 0-10 po vestini sa udelom uzivo; menja se bilo kad posle osnivanja (REQ-SW-260).
// canEdit=false: samo pregled (tudji grad u multiplayeru).
// guidance: smjernice KF (REQ-SW-814) - klizaci i brza usmjerenja ostaju u opsegu cilj +- odstupanje.
function UniversityFocusEditor({ university, isBusy, onSave, canEdit = true, guidance = null }) {
  const bounds = resolveGuidanceBounds(guidance, UNIVERSITY_SKILL_WEIGHT_MAX);
  const fit = (weights) => fitToGuidance(weights, guidance);
  const [draft, setDraft] = useState(() => fit(university.skillWeights));
  const total = ENGINEER_SKILLS.reduce((sum, skill) => sum + (draft[skill.key] ?? 0), 0);
  const shares = total > 0 ? resolveSkillShares(draft) : Object.fromEntries(ENGINEER_SKILLS.map((skill) => [skill.key, 0]));
  const isDirty = !sameWeights(draft, university.skillWeights);
  const outsideGuidance = Boolean(bounds) && !sameWeights(fit(university.skillWeights), university.skillWeights);
  const setWeight = (key, value) => setDraft((current) => fit({ ...current, [key]: Number(value) }));
  const disabled = isBusy || !canEdit;

  return (
    <section className="asset-detail-section university-focus" aria-label="Usmjerenje diplomaca">
      <header className="university-focus-head">
        <h3>Usmjerenje diplomaca</h3>
        <small className="ui-muted">{canEdit ? 'važi od sljedećeg poteza, bez troška' : 'samo vlasnik može mijenjati usmjerenje'}</small>
      </header>
      <SegmentFillBar
        className="university-skill-bar tall"
        label="Udio vještina diplomaca"
        segments={ENGINEER_SKILLS.map((skill) => ({
          key: skill.key,
          className: `skill-${skill.key}`,
          width: shares[skill.key] * 100
        }))}
      />
      <div className="university-focus-presets" role="group" aria-label="Brza usmjerenja">
        {PRESETS.map((preset) => {
          const weights = fit(defaultSkillWeights(preset.key));
          return (
            <button key={preset.key} type="button" className={`education-chip skill-${preset.key} ${sameWeights(draft, weights) ? 'active' : ''}`}
              disabled={disabled} onClick={() => setDraft(weights)}
              title={preset.key === 'general' ? 'Sve vještine podjednako' : `Forsiraj ${preset.label.toLowerCase()} (50% diplomaca)`}>
              {preset.icon ? <span className="education-chip-icon" aria-hidden="true">{preset.icon}</span> : null}
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
      <ul className={`university-focus-rows ${bounds ? 'has-guidance' : ''}`}>
        {ENGINEER_SKILLS.map((skill) => (
          <li key={skill.key} className={`skill-${skill.key}`}>
            <span className="university-focus-skill" title={skill.effect}>
              <span aria-hidden="true">{skillMeta(skill.key).icon}</span> {skill.label}
            </span>
            <input type="range" min={bounds?.[skill.key]?.min ?? 0} max={bounds?.[skill.key]?.max ?? UNIVERSITY_SKILL_WEIGHT_MAX} step="1"
              value={draft[skill.key] ?? 0} disabled={disabled}
              aria-label={`Težina: ${skill.label}`} onChange={(event) => setWeight(skill.key, event.target.value)} />
            <span className="university-focus-weight">{draft[skill.key] ?? 0}</span>
            <strong className="university-focus-share">{formatShare(shares[skill.key], 0)}</strong>
            {bounds?.[skill.key] ? (
              <small className="university-focus-guidance" title="Smjernica KF i dozvoljeni opseg">
                KF {bounds[skill.key].goal} · {bounds[skill.key].min}-{bounds[skill.key].max}
              </small>
            ) : null}
          </li>
        ))}
      </ul>
      {outsideGuidance ? (
        <p className="so-note">Sadašnje usmjerenje je van smjernica KF; klizači su već vraćeni u dozvoljeni opseg, sačuvaj ga.</p>
      ) : null}
      {total === 0 ? <p className="so-note is-error">Bar jedna vještina mora imati težinu veću od nule.</p> : null}
      {canEdit ? (
        <div className="university-focus-actions">
          <GameButton variant="primary" disabled={!isDirty || total === 0 || isBusy} onClick={() => onSave(draft)}>
            {isBusy ? 'Čuvanje…' : 'Sačuvaj usmjerenje'}
          </GameButton>
          {isDirty ? <GameButton variant="ghost" disabled={isBusy} onClick={() => setDraft(fit(university.skillWeights))}>Poništi</GameButton> : null}
        </div>
      ) : null}
    </section>
  );
}

export default UniversityFocusEditor;
