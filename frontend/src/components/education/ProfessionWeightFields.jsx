import { ENGINEER_PROFESSIONS, UNIVERSITY_PROFESSION_WEIGHT_MAX, defaultProfessionWeights, resolveProfessionShares } from '../../../../shared/education/index.js';
import { formatShare } from '../../utils/educationUi';

const sameProfessions = (left, right) => ENGINEER_PROFESSIONS.every(({ key }) => left[key] === right[key]);
const totalProfessionWeight = (weights) => ENGINEER_PROFESSIONS.reduce((sum, { key }) => sum + (weights[key] ?? 0), 0);

// Težine struka sa udjelom diplomaca uživo, za jedan univerzitet i za više njih (REQ-SW-1591).
function ProfessionWeightFields({ weights, disabled = false, onChange }) {
  const shares = totalProfessionWeight(weights) > 0 ? resolveProfessionShares(weights) : null;
  const even = defaultProfessionWeights();
  return (
    <>
      <div className="university-focus-presets" role="group" aria-label="Brza usmjerenja na struke">
        <button type="button" className={`education-chip ${sameProfessions(weights, even) ? 'active' : ''}`} disabled={disabled} onClick={() => onChange(even)}>
          <span>Ravnomjerno</span>
        </button>
      </div>
      <ul className="university-focus-rows profession-rows">
        {ENGINEER_PROFESSIONS.map(({ key, label }) => (
          <li key={key}>
            <span className="university-focus-skill">{label}</span>
            <input type="range" min={0} max={UNIVERSITY_PROFESSION_WEIGHT_MAX} step="1" value={weights[key] ?? 0} disabled={disabled}
              aria-label={`Težina: ${label}`} onChange={(event) => onChange({ ...weights, [key]: Number(event.target.value) })} />
            <span className="university-focus-weight">{weights[key] ?? 0}</span>
            <strong className="university-focus-share">{formatShare(shares?.[key] ?? 0, 0)}</strong>
          </li>
        ))}
      </ul>
      {shares ? null : <p className="so-note is-error">Bar jedna struka mora imati težinu veću od nule.</p>}
    </>
  );
}

export { sameProfessions, totalProfessionWeight };
export default ProfessionWeightFields;
