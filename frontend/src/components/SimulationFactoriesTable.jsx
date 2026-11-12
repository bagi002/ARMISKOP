import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import EconomySortHeader from './EconomySortHeader';
import OwnedLink from './multiplayer/OwnedLink';
import { useMultiplayer } from '../context/MultiplayerContext';
import FactoryXpMeter from './FactoryXpMeter';
import {
  cityPath,
  compareBySortKey,
  formatEur,
  formatPopulation,
  formatXp,
  statePath,
  toggleSort
} from '../utils/cityEconomyUi';

const allColumns = [
  { key: 'name', label: 'Fabrika' },
  { key: 'cityName', label: 'Grad' },
  { key: 'stateName', label: 'Drzava' },
  { key: 'xp', label: 'Nivo i XP', numeric: true },
  { key: 'workers', label: 'Radnici', numeric: true },
  { key: 'profit', label: 'Profit / potez', numeric: true },
  { key: 'xpDecay', label: 'Gubitak / potez', numeric: true }
];

// Sortabilna tabela fabrika; klik na red otvara grad u kome se fabrika nalazi.
function SimulationFactoriesTable({ simulationId, factories, showState = true, emptyText = 'Nema fabrika za prikaz.' }) {
  const navigate = useNavigate();
  const { ownsState } = useMultiplayer();
  const [sortConfig, setSortConfig] = useState({ key: 'xp', direction: 'desc' });
  const columns = showState ? allColumns : allColumns.filter((column) => column.key !== 'stateName');
  const rows = useMemo(
    () => [...factories].sort((left, right) => compareBySortKey(left, right, sortConfig)),
    [factories, sortConfig]
  );
  const stop = (event) => event.stopPropagation();

  return (
    <div className="states-table-wrap">
      <table className="states-table economy-table factories-table">
        <EconomySortHeader columns={columns} sortConfig={sortConfig} onSortChange={(key) => setSortConfig((previous) => toggleSort(previous, key))} />
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="muted-text">{emptyText}</td></tr>
          ) : rows.map((factory) => (
            <tr key={factory.id} className="state-row economy-city-row" onClick={() => (ownsState(factory.stateId) ? navigate(cityPath(simulationId, factory.cityId)) : null)}>
              <td>
                <span className="economy-state-name">
                  <strong>{factory.name}</strong>
                  {factory.dropsNextTurn ? <span className="city-rank-badge warning">Pada nivo</span> : null}
                </span>
              </td>
              <td>
                <OwnedLink owned={ownsState(factory.stateId)} to={cityPath(simulationId, factory.cityId)} onClick={stop}>{factory.cityName}</OwnedLink>
                {factory.cityIsCapital ? <span className="muted-text"> ★</span> : null}
              </td>
              {showState ? (
                <td>
                  <OwnedLink owned={ownsState(factory.stateId)} to={statePath(simulationId, factory.stateId)} className="economy-state-name" onClick={stop}>
                    <span className="map-legend-swatch" style={{ background: factory.stateColor ?? '#6b7a74' }} />
                    {factory.stateName}
                  </OwnedLink>
                </td>
              ) : null}
              <td className="factories-table-xp"><FactoryXpMeter factory={factory} compact /></td>
              <td className="numeric">{formatPopulation(factory.workers)} / {formatPopulation(factory.capacity)}</td>
              <td className="numeric positive" title={`Planirano ${formatEur(factory.plannedProfit)} pri punoj popunjenosti`}>
                {formatEur(factory.profit)}
                {factory.staffingPercent < 100 ? <span className="muted-text"> · {Math.round(factory.staffingPercent)}%</span> : null}
              </td>
              <td className="numeric negative">-{formatXp(factory.xpDecay)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default SimulationFactoriesTable;
