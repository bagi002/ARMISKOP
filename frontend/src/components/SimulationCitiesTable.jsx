import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EconomySortHeader from './EconomySortHeader';
import {
  cityPath,
  compareBySortKey,
  formatEur,
  formatInfrastructure,
  formatPercent,
  formatPopulation,
  resolveUnemploymentTone,
  statePath,
  toggleSort
} from '../utils/cityEconomyUi';

const allColumns = [
  { key: 'name', label: 'Grad' },
  { key: 'stateName', label: 'Drzava' },
  { key: 'population', label: 'Stanovnika', numeric: true },
  { key: 'infrastructure', label: 'Infrastruktura', numeric: true },
  { key: 'unemploymentPercent', label: 'Nezaposlenost', numeric: true },
  { key: 'factoryCount', label: 'Fabrike', numeric: true },
  { key: 'projectedIncome', label: 'Prihod / potez', numeric: true },
  { key: 'lastChange', label: 'Promena (pret. potez)', numeric: true }
];

// Sortabilna tabela gradova; showState = false sakriva kolonu drzave (stranica drzave).
function SimulationCitiesTable({ simulationId, cities, showState = true, emptyText = 'Nema gradova za prikaz.' }) {
  const navigate = useNavigate();
  const [sortConfig, setSortConfig] = useState({ key: 'population', direction: 'desc' });
  const columns = showState ? allColumns : allColumns.filter((column) => column.key !== 'stateName');
  const rows = useMemo(
    () => cities
      .map((city) => ({
        ...city,
        projectedIncome: city.projectedTaxIncome + city.projectedFactoryIncome,
        lastChange: city.lastBirths - city.lastDeaths
      }))
      .sort((left, right) => compareBySortKey(left, right, sortConfig)),
    [cities, sortConfig]
  );

  return (
    <div className="states-table-wrap">
      <table className="states-table economy-table">
        <EconomySortHeader columns={columns} sortConfig={sortConfig} onSortChange={(key) => setSortConfig((previous) => toggleSort(previous, key))} />
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="muted-text">{emptyText}</td></tr>
          ) : rows.map((city) => (
            <tr key={city.id} className="state-row economy-city-row" onClick={() => navigate(cityPath(simulationId, city.id))}>
              <td>
                <span className="economy-state-name">
                  <Link to={cityPath(simulationId, city.id)} onClick={(event) => event.stopPropagation()}>{city.name}</Link>
                  {city.isCapital ? <span className="city-rank-badge capital">Glavni grad</span> : null}
                  {city.decliningFactoryCount > 0 ? (
                    <span className="city-rank-badge warning" title="Fabrike koje bez ulaganja sledeceg poteza padaju nivo">
                      {city.decliningFactoryCount} pada nivo
                    </span>
                  ) : null}
                </span>
              </td>
              {showState ? (
                <td>
                  <Link
                    to={statePath(simulationId, city.stateId)}
                    className="economy-state-name"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <span className="map-legend-swatch" style={{ background: city.stateColor ?? '#6b7a74' }} />
                    {city.stateName}
                  </Link>
                </td>
              ) : null}
              <td className="numeric">{formatPopulation(city.population)}</td>
              <td className="numeric">{formatInfrastructure(city.infrastructure)}</td>
              <td className={`numeric ${resolveUnemploymentTone(city.unemploymentPercent)}`}>{formatPercent(city.unemploymentPercent)}</td>
              <td className="numeric" title={`Ukupno ${city.factoryLevelTotal ?? 0} nivoa`}>
                {city.factoryCount}{city.factoryCount > 0 ? <span className="muted-text"> · nv. {city.factoryLevelTotal}</span> : null}
              </td>
              <td className="numeric">{formatEur(city.projectedIncome)}</td>
              <td className={`numeric ${city.lastChange > 0 ? 'positive' : ''} ${city.lastChange < 0 ? 'negative' : ''}`}>
                {city.lastChange > 0 ? '+' : ''}{formatPopulation(city.lastChange)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default SimulationCitiesTable;
