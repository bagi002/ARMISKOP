import { ENGINEER_PERKS } from '../../../../shared/education/index.js';
import { MINISTRIES } from '../../utils/governmentEngine';

// Filter inzenjera po perku sa posla (REQ-SW-1741), po vladinom perku ili po ministarstvu kome pripada (REQ-SW-308).
function EngineerPerkSelect({ perks, value, onChange }) {
  return (
    <select value={value} aria-label="Filter po perku" onChange={(event) => onChange(event.target.value)}>
      <option value="">Svi perkovi</option>
      <optgroup label="Perkovi na poslu">
        {ENGINEER_PERKS.map((perk) => <option key={perk.key} value={`work:${perk.key}`}>{perk.label}</option>)}
      </optgroup>
      {MINISTRIES.map((ministry) => (
        <optgroup key={ministry.key} label={`Vladin perk · ${ministry.label}`}>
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
