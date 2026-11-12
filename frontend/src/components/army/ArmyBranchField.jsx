import { ARMY_BRANCHES } from '../../../../shared/weapons/armyBranchPolicy.js';

// Vid vojske (REQ-SW-470): samo za holding na vrhu vojske; vid nije formacija na mapi i nema broj u nazivu.
function ArmyBranchField({ value, isSaving, onChange }) {
  return (
    <label>
      Vid vojske
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isSaving}>
        <option value="">Obicna holding grupa</option>
        {ARMY_BRANCHES.map((branch) => (
          <option key={branch.key} value={branch.key}>
            {branch.short} - {branch.label}
          </option>
        ))}
      </select>
      <small>Vid (KoV, RV i PVO, RM) se ne prikazuje na mapi i ne ulazi u nazive ni nivoe jedinica.</small>
    </label>
  );
}

export default ArmyBranchField;
