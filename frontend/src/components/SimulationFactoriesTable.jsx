import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import OwnedLink from './multiplayer/OwnedLink';
import { useMultiplayer } from '../context/MultiplayerContext';
import FactoryXpMeter from './FactoryXpMeter';
import { cityPath, formatEur, formatPopulation, formatXp, statePath } from '../utils/cityEconomyUi';
import { FACTORY_TABLE_COLUMNS, resolveRowActivation, selectColumns } from '../utils/dossierUi';
import { Chip, DataTable } from './ui';

// Tabela fabrika (REQ-SW-587): DataTable sa sortiranjem; klik bira red, drugi klik (ili Enter) otvara grad fabrike.
function SimulationFactoriesTable({ simulationId, factories, showState = true, emptyText = 'Nema fabrika za prikaz.' }) {
  const navigate = useNavigate();
  const { ownsState } = useMultiplayer();
  const [selectedKey, setSelectedKey] = useState(null);
  const stop = (event) => event.stopPropagation();

  const columns = useMemo(() => {
    const renderers = {
      name: (factory) => (
        <span className="dossier-cell-name">
          <strong>{factory.name}</strong>
          {factory.dropsNextTurn ? <Chip tone="red">Pada nivo</Chip> : null}
        </span>
      ),
      cityName: (factory) => (
        <span>
          <OwnedLink owned={ownsState(factory.stateId)} to={cityPath(simulationId, factory.cityId)} onClick={stop}>{factory.cityName}</OwnedLink>
          {factory.cityIsCapital ? ' ★' : null}
        </span>
      ),
      stateName: (factory) => (
        <OwnedLink owned={ownsState(factory.stateId)} to={statePath(simulationId, factory.stateId)} className="dossier-cell-name" onClick={stop}>
          <span className="map-legend-swatch" style={{ background: factory.stateColor ?? 'var(--ui-dim)' }} />
          {factory.stateName}
        </OwnedLink>
      ),
      xp: (factory) => <FactoryXpMeter factory={factory} compact />,
      workers: (factory) => `${formatPopulation(factory.workers)} / ${formatPopulation(factory.capacity)}`,
      profit: (factory) => (
        <span className="is-positive" title={`Planirano ${formatEur(factory.plannedProfit)} pri punoj popunjenosti`}>
          {formatEur(factory.profit)}
          {factory.staffingPercent < 100 ? <small> · {Math.round(factory.staffingPercent)}%</small> : null}
        </span>
      ),
      xpDecay: (factory) => <span className="is-negative">-{formatXp(factory.xpDecay)}</span>
    };
    return selectColumns(FACTORY_TABLE_COLUMNS, { showState }).map((column) => ({ ...column, render: renderers[column.key] }));
  }, [showState, simulationId, ownsState]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSelect = (factory) => {
    const action = resolveRowActivation({ selectedKey, rowKey: factory.id, canOpen: ownsState(factory.stateId) });
    if (action === 'open') navigate(cityPath(simulationId, factory.cityId));
    else setSelectedKey(factory.id);
  };

  return (
    <DataTable columns={columns} rows={factories} initialSort={{ key: 'xp', direction: 'desc' }} selectedKey={selectedKey}
      onSelect={onSelect} emptyTitle="Nema fabrika" emptyMessage={emptyText} label="Fabrike" />
  );
}

export default SimulationFactoriesTable;
