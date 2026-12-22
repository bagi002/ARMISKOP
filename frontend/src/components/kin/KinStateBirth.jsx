import { useState } from 'react';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { resolveBirthShareDelta, resolveForeignBirthShareCost } from '../../utils/economyEngine.js';
import { WorkForm } from '../komanda';
import { DataTable } from '../ui';

const FULL_SHARE = 99.9999;
const COLUMNS = [
  { key: 'name', label: 'Grad', sortable: true },
  { key: 'population', label: 'Stanovnici', numeric: true, sortable: true, render: (city) => formatPopulation(city.population) },
  { key: 'sharePercent', label: 'Tvoja nacija', numeric: true, sortable: true, render: (city) => formatPercent(city.sharePercent) },
  { key: 'birthPercent', label: 'Udio rođenih', numeric: true, sortable: true, render: (city) => formatPercent(city.birthPercent) }
];

// Ulaganje u rast nacije u gradovima izabrane države (REQ-SW-650, REQ-SW-1364); početni grad je prvi u kojem udio
// rođenih još može rasti.
function KinStateBirth({ stateName, kin, record, busy, onInvest }) {
  const [cityId, setCityId] = useState(null);
  const [points, setPoints] = useState(String(Math.min(5, record.maxPointsPerAction)));
  const city = kin.cities.find((entry) => entry.id === cityId) ?? kin.cities.find((entry) => entry.birthPercent < FULL_SHARE) ?? kin.cities[0] ?? null;
  if (!city) return <p>{stateName} nema gradova u kojima možeš ulagati u rast nacije.</p>;
  const value = Number(points);
  const isValid = Number.isInteger(value) && value >= 1 && value <= record.maxPointsPerAction;
  const isFull = city.birthPercent >= FULL_SHARE;
  const cost = isValid ? record.infrastructureFactor * resolveForeignBirthShareCost(city.birthPercent, city.population, value) : 0;
  const forecast = isValid ? city.birthPercent + resolveBirthShareDelta(city.birthPercent, value) : null;
  const problem = !isValid ? `Unesi od 1 do ${record.maxPointsPerAction} poena.` : cost > record.budgets.foreign ? 'Nedovoljno u kasi Spoljne obaveze.' : null;
  return (
    <>
      <p>
        Ulaganje mijenja udio među budućim rođenima, ne ljude koji već žive u gradu. Trošak je {record.birthMultiplier} puta veći nego u
        svojoj državi. Prag ustanka je {formatPercent(record.majorityPercent)}.
      </p>
      <DataTable label={`Gradovi države ${stateName}`} columns={COLUMNS} rows={kin.cities} selectedKey={city.id} onSelect={(entry) => setCityId(entry.id)} />
      <h3>{city.name}</h3>
      {isFull ? <p>Udio je već 100%.</p> : (
        <WorkForm busy={busy} submitLabel="Uloži u rast nacije" submitError={problem} onSubmit={() => onInvest(city, value)}
          note={isValid ? <p>Udio rođenih {formatPercent(city.birthPercent)} → {formatPercent(forecast)} · Trošak {formatEur(cost)}</p> : null}>
          <label className="kin-field"><span>Procentni poeni</span>
            <input type="number" min="1" max={record.maxPointsPerAction} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
          </label>
        </WorkForm>
      )}
    </>
  );
}

export default KinStateBirth;
