import { useEffect } from 'react';

// Vojska kupca koja prima opremu; jedinica se bira tek posle potpisa ugovora (REQ-SW-205).
function ArmyTargetFields({ armies, stateId, value, onChange }) {
  const stateArmies = armies.filter((army) => Number(army.stateId) === Number(stateId));

  useEffect(() => {
    if (!value.armyId && stateArmies[0]) onChange({ armyId: String(stateArmies[0].id) });
  }, [stateId, stateArmies.length]);

  return (
    <div className="co-fields procurement-army-target">
      <label>
        Vojska kupca
        <select value={value.armyId} onChange={(event) => onChange({ armyId: event.target.value })}>
          <option value="">{stateArmies.length > 0 ? 'Izaberi vojsku' : 'Drzava nema vojsku'}</option>
          {stateArmies.map((army) => <option key={army.id} value={army.id}>{army.name}</option>)}
        </select>
      </label>
      <p className="ui-muted">Jedinice koje primaju naoruzanje biras posle potpisa ugovora.</p>
    </div>
  );
}

export default ArmyTargetFields;
