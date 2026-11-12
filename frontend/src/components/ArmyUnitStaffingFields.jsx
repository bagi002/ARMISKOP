import { PERSONNEL_LIMITS, UNIT_TYPES, resolveDefaultPersonnel } from '../../../shared/weapons/unitFormationPolicy.js';

// Tip, ljudstvo i automatska popuna jedinice (REQ-SW-317, REQ-SW-323, REQ-SW-325).
function ArmyUnitStaffingFields({ staffing, isReserveZone, onChange }) {
  if (isReserveZone) {
    return (
      <p className="muted-text army-staffing-hint">
        Jedinica u zoni Rezerve nema ljude; tip i ljudstvo se postavljaju kada izadje iz Rezerve.
      </p>
    );
  }

  const handleTypeChange = (event) => {
    const unitType = event.target.value;
    const keepPersonnel = staffing.personnelTouched && staffing.personnel !== '';
    onChange({
      ...staffing,
      unitType,
      personnel: keepPersonnel ? staffing.personnel : String(resolveDefaultPersonnel(unitType))
    });
  };

  return (
    <>
      <label>
        Tip jedinice
        <select value={staffing.unitType} onChange={handleTypeChange}>
          {UNIT_TYPES.map((type) => (
            <option key={type.key} value={type.key}>
              {type.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        Ljudstvo ({PERSONNEL_LIMITS.min}-{PERSONNEL_LIMITS.max.toLocaleString('sr-RS')})
        <input
          type="number"
          min={PERSONNEL_LIMITS.min}
          max={PERSONNEL_LIMITS.max}
          step={1}
          value={staffing.personnel}
          onChange={(event) => onChange({ ...staffing, personnel: event.target.value, personnelTouched: true })}
          required
        />
      </label>

      <label className="army-staffing-checkbox">
        <input
          type="checkbox"
          checked={staffing.autoRefill}
          onChange={(event) => onChange({ ...staffing, autoRefill: event.target.checked })}
        />
        Automatska popuna iz Rezerve svakog poteza
      </label>
    </>
  );
}

export default ArmyUnitStaffingFields;
