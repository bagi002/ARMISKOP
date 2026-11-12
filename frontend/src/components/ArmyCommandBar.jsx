import { useState } from 'react';
import { Link } from 'react-router-dom';
import { updateArmyBaseCity } from '../api/simulationMovementApi';
import ArmyDeleteAction from './ArmyDeleteAction';
import ArmyNameEditor from './ArmyNameEditor';
import { formatRoundedNumber } from '../utils/displayNumber';

// Zaglavlje vojske: identitet, 4 pokazatelja i glavna akcija (REQ-SW-036, REQ-SW-271).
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

function ArmyCommandBar({ army, simulationId, holdingCount, unitCount, onOpenAddWeapon }) {
  const kpis = [
    { key: 'points', label: 'Borbeni poeni', value: formatRoundedNumber(army.points ?? 0) },
    { key: 'weapons', label: 'Naoruzanje', value: `${formatRoundedNumber(army.totalWeaponCount ?? 0)} kom` },
    { key: 'structure', label: 'Struktura', value: `${formatRoundedNumber(holdingCount)} grupa · ${formatRoundedNumber(unitCount)} jedinica` },
    { key: 'upkeep', label: 'Odrzavanje / potez', value: `${formatRoundedNumber(army.upkeep?.perTurn ?? 0)} EUR`, tone: 'is-cost' }
  ];
  if (army.budget) {
    kpis.push({
      key: 'budget',
      label: 'Budzet vojske',
      value: `${formatRoundedNumber(army.budget.balance)} EUR`,
      hint: `raspolozivo posle obaveza ${formatRoundedNumber(army.budget.spendable)} EUR`,
      tone: army.budget.balance < 0 ? 'is-cost' : ''
    });
  }

  return (
    <section className="panel-card armyv3-commandbar">
      <div className="armyv3-commandbar-top">
        <div className="armyv3-commandbar-identity">
          <Link to={`/simulations/${simulationId}/armies`} className="armyv3-back-link">← Vojske</Link>
          <ArmyNameEditor key={army.id} army={army} simulationId={simulationId} />
          <span className="state-badge member">{army.stateName}</span>
          <ArmyBaseCitySelect army={army} simulationId={simulationId} />
        </div>
        <div className="armyv3-commandbar-actions">
          <ArmyDeleteAction army={army} simulationId={simulationId} />
          <button type="button" className="button primary" onClick={onOpenAddWeapon}>
            Naruci naoruzanje
          </button>
        </div>
      </div>

      <dl className="armyv3-kpis">
        {kpis.map((kpi) => (
          <div key={kpi.key} className={`armyv3-kpi ${kpi.tone ?? ''}`}>
            <dt>{kpi.label}</dt>
            <dd>{kpi.value}</dd>
            {kpi.hint ? <small className="armyv3-kpi-hint">{kpi.hint}</small> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}

export default ArmyCommandBar;
