import { UNIT_ELITE_LEVELS } from '../../../../shared/weapons/unitElitePolicy.js';

// Rang jedinice pri kreiranju (Issue #364): obavezan izbor, unaprijed popunjen podrazumijevanim nivoom.
function ArmyUnitRankField({ value, isSaving = false, onChange }) {
  return (
    <label>
      Rang jedinice
      <select value={value} required disabled={isSaving} onChange={(event) => onChange(event.target.value)}>
        {UNIT_ELITE_LEVELS.map((entry) => (
          <option key={entry.level} value={entry.level}>
            {entry.level} - {entry.label}
          </option>
        ))}
      </select>
      <small>Elitnije jedinice prve dobijaju novo naoružanje.</small>
    </label>
  );
}

export default ArmyUnitRankField;
