import { useState } from 'react';
import { resolveBirthShareDelta, resolveForeignBirthShareCost } from '../../utils/economyEngine.js';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { DataTable, GameButton } from '../ui';

const COLUMNS = [
  { key: 'name', label: 'Grad', sortable: true },
  { key: 'stateName', label: 'Drzava', sortable: true },
  { key: 'population', label: 'Stanovnici', align: 'right', sortable: true, render: (city) => formatPopulation(city.population) },
  { key: 'sharePercent', label: 'Tvoja nacija', align: 'right', sortable: true, render: (city) => formatPercent(city.sharePercent) },
  { key: 'birthPercent', label: 'Udio rodjenih', align: 'right', sortable: true, render: (city) => formatPercent(city.birthPercent) }
];

// Ulaganje u svoju nacionalnost u tudjem gradu, 3x skuplje (REQ-SW-650).
function KinBirthSection({ record, busy, onInvest }) {
  const [cityId, setCityId] = useState(null);
  const [points, setPoints] = useState('5');
  const city = record.cities.find((entry) => entry.id === cityId) ?? null;
  const value = Number(points);
  const valid = Number.isInteger(value) && value >= 1 && value <= record.maxPointsPerAction;
  const isFull = Boolean(city) && city.birthPercent >= 99.9999;
  const cost = city && valid ? record.infrastructureFactor * resolveForeignBirthShareCost(city.birthPercent, city.population, value) : 0;
  const canAfford = cost <= record.budgets.infrastructure;

  return (
    <div className="kin-section">
      <h4>Udio rodjenih u tudjim gradovima</h4>
      <p className="ui-muted">
        {record.birthMultiplier}x skuplje nego u svojoj drzavi, iz kase Infrastruktura ({formatEur(record.budgets.infrastructure)}).
        Mijenja nacionalnost buducih rodjenih, ne ljudi koji vec zive u gradu.
      </p>
      <DataTable wrapClassName="kin-cities" label="Tudji gradovi" columns={COLUMNS} rows={record.cities} selectedKey={cityId}
        onSelect={(row) => setCityId(row.id)} emptyTitle="Nema tudjih gradova" />
      {!city ? <p className="ui-muted">Izaberi grad u tabeli.</p> : null}
      {city && isFull ? <p className="ui-muted">{city.name}: udio je vec 100%.</p> : null}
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
              {' · '}{formatEur(cost)}{canAfford ? '' : ' · nedovoljno u kasi'}
            </span>
          ) : null}
          <GameButton type="submit" variant="primary" disabled={busy || !valid || !canAfford}>Ulozi</GameButton>
        </form>
      ) : null}
    </div>
  );
}

export default KinBirthSection;
