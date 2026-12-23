import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import OwnedLink from './multiplayer/OwnedLink';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useCityLink } from '../context/ConfederationViewContext';
import { readDirectoryOrder, updateDirectoryOrder } from '../utils/atlasDirectoryUi';
import { sortRows } from '../utils/uiKit';
import { scrollToElement } from '../utils/scrollToElement';
import FactoryXpMeter from './FactoryXpMeter';
import { withReturnPath } from '../utils/cityReturnPath';
import { cityPath, formatEur, formatPopulation, formatXp, statePath } from '../utils/cityEconomyUi';
import { FACTORY_TABLE_COLUMNS, resolveRowActivation, selectColumns } from '../utils/dossierUi';
import { Chip, DataTable } from './ui';

// Tabela fabrika (REQ-SW-587): DataTable sa sortiranjem; klik bira red, drugi klik (ili Enter) otvara grad fabrike.
// Sa `selection` (registar Svijeta, REQ-SW-1388) izbor i redoslijed stoje u adresi, a pravo pristupa u dosijeu.
const FACTORY_DEFAULT_ORDER = { key: 'xp', direction: 'desc' };

function factoryDetailPath(href, factory, returnTo) {
  const selection = new URLSearchParams({ tab: 'factories', factory: factory.id });
  return withReturnPath(`${href}${href.includes('?') ? '&' : '?'}${selection}`, typeof returnTo === 'function' ? returnTo(factory) : returnTo);
}

function SimulationFactoriesTable({ simulationId, factories, showState = true, returnTo, scoped = false, highlightId = '', emptyText = 'Nema fabrika za prikaz.', selection, emptyAction }) {
  const navigate = useNavigate();
  const { ownsState } = useMultiplayer();
  const [params, setParams] = useSearchParams();
  const { cityHref, canOpenCity } = useCityLink();
  const [localSelected, setSelectedKey] = useState(highlightId ? Number(highlightId) : null);
  const selectedKey = selection ? selection.id : localSelected;
  const selectedRef = useRef(null);
  const canOpen = scoped ? canOpenCity : ownsState;
  const detailPath = (factory) => factoryDetailPath(
    scoped ? cityHref(simulationId, factory.cityId, factory.stateId) : cityPath(simulationId, factory.cityId),
    factory, returnTo
  );

  useEffect(() => {
    if (!scoped || !highlightId) return;
    selectedRef.current?.querySelector('a')?.focus({ preventScroll: true });
    scrollToElement(selectedRef.current, { block: 'nearest' });
  }, [scoped, highlightId]);
  const stop = (event) => event.stopPropagation();

  const columns = useMemo(() => {
    const renderers = {
      name: (factory) => (
        <span className="dossier-cell-name">
          <OwnedLink owned={canOpen(factory.stateId)} to={detailPath(factory)} onClick={stop}>
            {factory.name}
          </OwnedLink>
          {!selection && !canOpen(factory.stateId) ? <Chip>Samo pregled</Chip> : null}
          {factory.dropsNextTurn ? <Chip tone="red">Pada nivo</Chip> : null}
        </span>
      ),
      cityName: (factory) => (
        <span>
          <OwnedLink owned={canOpen(factory.stateId)} to={detailPath(factory)} onClick={stop}>{factory.cityName}</OwnedLink>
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
    return selectColumns(FACTORY_TABLE_COLUMNS, { showState }).map((column) => ({ ...column, longText: ['name', 'cityName', 'stateName'].includes(column.key), render: renderers[column.key] }));
  }, [showState, simulationId, ownsState, canOpen, cityHref, returnTo, Boolean(selection)]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSelect = (factory) => {
    const action = resolveRowActivation({ selectedKey, rowKey: factory.id, canOpen: canOpen(factory.stateId) });
    if (action === 'open') navigate(detailPath(factory));
    else if (selection) selection.onChange(factory.id);
    else setSelectedKey(factory.id);
  };

  const order = readDirectoryOrder(params, columns, FACTORY_DEFAULT_ORDER);
  const keepsOrder = scoped || Boolean(selection);
  const rows = keepsOrder ? sortRows(factories, columns, order) : factories;
  const onSortChange = keepsOrder
    ? (key) => setParams((current) => updateDirectoryOrder(current, order, key), { replace: true })
    : undefined;

  return (
    <DataTable columns={columns} rows={rows} initialSort={FACTORY_DEFAULT_ORDER} selectedKey={selectedKey}
      sort={order} onSortChange={onSortChange} stickyHeader={keepsOrder} emptyAction={emptyAction}
      rowProps={selection ? (factory) => ({ 'data-world-entry': factory.id }) : (factory) => String(factory.id) === highlightId ? { ref: selectedRef } : undefined}
      onSelect={onSelect} emptyTitle="Nema fabrika" emptyMessage={emptyText} label="Fabrike" />
  );
}

export { FACTORY_DEFAULT_ORDER, factoryDetailPath };
export default SimulationFactoriesTable;
