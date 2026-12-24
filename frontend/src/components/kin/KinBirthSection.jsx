import { useState } from 'react';
import { resolveBirthShareDelta, resolveForeignBirthShareCost } from '../../utils/economyEngine.js';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { DataTable, GameButton } from '../ui';

const COLUMNS = [
  { key: 'name', label: 'Grad', sortable: true },
  { key: 'stateName', label: 'Država', sortable: true },
  { key: 'population', label: 'Stanovnici', align: 'right', sortable: true, render: (city) => formatPopulation(city.population) },
  { key: 'sharePercent', label: 'Tvoja nacija', align: 'right', sortable: true, render: (city) => formatPercent(city.sharePercent) },
  { key: 'birthPercent', label: 'Udio rođenih', align: 'right', sortable: true, render: (city) => formatPercent(city.birthPercent) }
];

// Ulaganje u svoju nacionalnost u tudjem gradu, 3x skuplje (REQ-SW-650).
function KinBirthSection({ record, busy, onInvest }) {
  const [cityId, setCityId] = useState(null);
  const [stateFilter, setStateFilter] = useState('');
  const stateNames = [...new Set(record.cities.map((entry) => entry.stateName))].sort((left, right) => left.localeCompare(right));
  const rows = stateFilter ? record.cities.filter((entry) => entry.stateName === stateFilter) : record.cities;
  const [points, setPoints] = useState('5');
  const city = record.cities.find((entry) => entry.id === cityId) ?? null;
  const value = Number(points);
  const valid = Number.isInteger(value) && value >= 1 && value <= record.maxPointsPerAction;
  const isFull = Boolean(city) && city.birthPercent >= 99.9999;
  const cost = city && valid ? record.infrastructureFactor * resolveForeignBirthShareCost(city.birthPercent, city.population, value) : 0;
  const canAfford = cost <= record.budgets.foreign;

  const picker = (
    <label className="kin-field kin-filter">
        <span>Država</span>
        <select value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}>
          <option value="">Sve države</option>
          {stateNames.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
  );
  return (
    <div className="kin-section">
      <p className="ui-muted">
        Više tvoje nacije među rođenima postepeno podiže njen udio u gradu, pa grad može preći prag ustanka
        ({formatPercent(record.majorityPercent)}).{' '}
        {record.birthMultiplier}x skuplje nego u svojoj državi, iz kase Spoljne obaveze ({formatEur(record.budgets.foreign)}).
        U svojoj državi rast nacije ide iz kase Infrastruktura.
        Mijenja nacionalnost budućih rođenih, ne ljudi koji već žive u gradu.
      </p>
      {picker}
      <DataTable wrapClassName="kin-cities" label="Tuđi gradovi" columns={COLUMNS} rows={rows} selectedKey={cityId}
        onSelect={(row) => setCityId(row.id)} emptyTitle="Nema tuđih gradova" />
      {!city ? <p className="ui-muted">Izaberi grad u tabeli.</p> : null}
      {city && isFull ? <p className="ui-muted">{city.name}: udio je već 100%.</p> : null}
      {city && !isFull ? (
        <form className="kin-row" onSubmit={(event) => {
          event.preventDefault();
          if (valid && canAfford) onInvest(city, value);
        }}>
          <label className="kin-field">
            <span>{city.name}: procentnih poena</span>
            <input type="number" min="1" max={record.maxPointsPerAction} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
          </label>
          {valid ? (
            <span className={canAfford ? 'ui-muted' : 'kin-shortage'}>
              {formatPercent(city.birthPercent)} → {formatPercent(city.birthPercent + resolveBirthShareDelta(city.birthPercent, value))}
              {' · '}{formatEur(cost)}{canAfford ? '' : ' · nedovoljno u kasi Spoljne obaveze'}
            </span>
          ) : null}
          <GameButton type="submit" variant="primary" disabled={busy || !valid || !canAfford}>Uloži</GameButton>
        </form>
      ) : null}
    </div>
  );
}

export default KinBirthSection;
