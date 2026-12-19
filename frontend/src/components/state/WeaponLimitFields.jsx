import { WEAPON_LIMIT_CATEGORIES } from '../../../../shared/confederation/weaponLimitPolicy.js';

// Limiti teskog naoruzanja clanice po tipu (REQ-SW-754); prazno = bez limita. counts: koliko clanica sada ima.
function WeaponLimitFields({ values, counts = null, disabled, ownerName = 'Republika', onChange }) {
  return WEAPON_LIMIT_CATEGORIES.map(({ category, label }) => (
    <label key={category} className="gov-decision-field">
      <span>{label}{counts ? ` (ima ${Number(counts[category]) || 0})` : ''}</span>
      <input type="number" min="0" step="1" placeholder="bez limita" value={values[category] ?? ''} disabled={disabled}
        aria-label={`${ownerName}: najviše, ${label}`} onChange={(event) => onChange(category, event.target.value)} />
    </label>
  ));
}

export default WeaponLimitFields;
