import { MINISTRIES } from '../../utils/governmentEngine';

// Filter inzenjera po perku ili po ministarstvu kome perk pripada (REQ-SW-308).
function EngineerPerkSelect({ perks, value, onChange }) {
  return (
    <select value={value} aria-label="Filter po perku" onChange={(event) => onChange(event.target.value)}>
      <option value="">Svi vladini perkovi</option>
      {MINISTRIES.map((ministry) => (
        <optgroup key={ministry.key} label={ministry.label}>
          <option value={`ministry:${ministry.key}`}>Svi perkovi: {ministry.short}</option>
          {perks.filter((perk) => perk.ministry === ministry.key).map((perk) => (
            <option key={perk.key} value={perk.key}>{perk.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export default EngineerPerkSelect;
