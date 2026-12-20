import { useEffect } from 'react';
import { FormField } from '../ui';

// Vojska kupca koja prima opremu; jedinica se bira tek posle potpisa ugovora (REQ-SW-205).
// FormField sa greškom uz polje (REQ-SW-1051).
function ArmyTargetFields({ armies, stateId, value, onChange, error = '' }) {
  const stateArmies = armies.filter((army) => Number(army.stateId) === Number(stateId));

  useEffect(() => {
    if (!value.armyId && stateArmies[0]) onChange({ armyId: String(stateArmies[0].id) });
  }, [stateId, stateArmies.length]);

  return (
    <div className="co-fields procurement-army-target">
      <FormField label="Vojska kupca" required error={error} help="Isporuka ide u Rezervu vojske. Odatle je raspoređuješ jedinicama.">
        <select value={value.armyId} onChange={(event) => onChange({ armyId: event.target.value })}>
          <option value="">{stateArmies.length > 0 ? 'Izaberi vojsku' : 'Država nema vojsku'}</option>
          {stateArmies.map((army) => <option key={army.id} value={army.id}>{army.name}</option>)}
        </select>
      </FormField>
    </div>
  );
}

export default ArmyTargetFields;
