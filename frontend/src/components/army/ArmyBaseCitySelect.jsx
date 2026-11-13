import { useState } from 'react';
import { updateArmyBaseCity } from '../../api/simulationMovementApi';

// Bazni grad vojske (REQ-SW-352): nove jedinice i jedinice izasle iz Rezerve nastaju u njemu.
function ArmyBaseCitySelect({ army, simulationId }) {
  const [value, setValue] = useState(army.baseCityId ?? '');
  const [error, setError] = useState('');
  if (!army.hasMap) return null;

  const change = async (cityId) => {
    setError('');
    try {
      await updateArmyBaseCity(simulationId, army.id, cityId === '' ? null : Number(cityId));
      setValue(cityId);
    } catch (changeError) {
      setError(changeError.message);
    }
  };

  return (
    <label className="armyv3-base-city" title={error || 'Nove jedinice nastaju u baznom gradu'}>
      Bazni grad
      <select value={value} onChange={(event) => change(event.target.value)}>
        <option value="">Glavni grad (podrazumijevano)</option>
        {(army.baseCityOptions ?? []).map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
      </select>
      {error ? <span className="form-message error">{error}</span> : null}
    </label>
  );
}

export default ArmyBaseCitySelect;
