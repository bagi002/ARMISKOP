import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { summarizeFactories } from '../../utils/factoryDirectoryUi';
import { cityPath, formatEur, formatPopulation, formatXp, statePath } from '../../utils/cityEconomyUi';
import { withReturnPath } from '../../utils/cityReturnPath';
import { readDirectoryOrder } from '../../utils/atlasDirectoryUi';
import { FACTORY_TABLE_COLUMNS } from '../../utils/dossierUi';
import { stateFilterLabel } from '../../utils/stateFilterUi';
import { sortRows } from '../../utils/uiKit';
import { selectedDirectoryEntry, worldDirectoryReturn } from '../../utils/worldDirectoryUi';
import FactoryXpMeter from '../FactoryXpMeter';
import SimulationFactoriesTable, { FACTORY_DEFAULT_ORDER, factoryDetailPath } from '../SimulationFactoriesTable';
import { Chip, GameButton, ScopeSwitch } from '../ui';
import { ResetWorldFilters, WorldDirectoryDesk, WorldDirectoryPreview } from './WorldDirectoryDesk';

function FactoryPreview({ factory, simulationId, returnTo }) {
  const { ownsState } = useMultiplayer();
  if (!factory) return <WorldDirectoryPreview />;
  const canOpen = ownsState(factory.stateId);
  const facts = [
    { label: 'Radnici', value: `${formatPopulation(factory.workers)} od ${formatPopulation(factory.capacity)}` },
    { label: 'Popunjenost', value: `${Math.round(factory.staffingPercent ?? 0)}%` },
    { label: 'Profit / potez', value: formatEur(factory.profit) },
    { label: 'Pri punoj popunjenosti', value: formatEur(factory.plannedProfit) },
    { label: 'Gubitak XP / potez', value: `-${formatXp(factory.xpDecay)}` }
  ];
  return (
    <WorldDirectoryPreview title={factory.name} subtitle={`${factory.cityName}${factory.cityIsCapital ? ' ★' : ''}, ${factory.stateName}`}
      access={{ label: canOpen ? 'Dosije dostupan' : 'Samo pregled', tone: canOpen ? 'green' : 'neutral' }} facts={facts}>
      {factory.dropsNextTurn ? <p><Chip tone="red">Pada nivo</Chip> Bez ulaganja XP poena sljedećeg poteza gubi nivo.</p> : null}
      <FactoryXpMeter factory={factory} />
      <div className="ks-world-preview-actions">
        {canOpen ? <GameButton size="small" variant="primary" to={factoryDetailPath(cityPath(simulationId, factory.cityId), factory, returnTo(factory.id))}>Otvori fabriku</GameButton> : null}
        {factory.stateId ? <GameButton size="small" to={withReturnPath(statePath(simulationId, factory.stateId), returnTo(factory.id))}>Otvori državu</GameButton> : null}
      </div>
    </WorldDirectoryPreview>
  );
}

function summaryFacts(factories) {
  const { levelTotal, workers, capacity, profit, xpDecay, decliningCount } = summarizeFactories(factories);
  return [
    { label: 'Nivoa', value: String(levelTotal) },
    { label: 'Radnici', value: `${formatPopulation(workers)} od ${formatPopulation(capacity)}` },
    { label: 'Profit / potez', value: formatEur(profit), tone: 'good' },
    { label: 'Gubitak XP / potez', value: formatXp(xpDecay) },
    { label: 'Pada nivo', value: String(decliningCount), tone: decliningCount > 0 ? 'bad' : undefined }
  ];
}

// Registar fabrika na Komandnom stolu (REQ-SW-1388): igrač počinje od svojih fabrika, dosije izabrane je desno.
function WorldFactoriesDesk({ simulationId, scoped, factories, ownCount, allCount, states, params, setParam, clear, canScope, mineOnly, setScope }) {
  const { pathname } = useLocation();
  const query = params.get('q') ?? '';
  const stateFilter = params.get('state') ?? '';
  const order = readDirectoryOrder(params, FACTORY_TABLE_COLUMNS, FACTORY_DEFAULT_ORDER);
  const selected = selectedDirectoryEntry(sortRows(factories, FACTORY_TABLE_COLUMNS, order), params.get('entry'));
  const returnTo = (id) => worldDirectoryReturn(pathname, params, id);
  const hasFilter = Boolean(query || stateFilter);
  const countLabel = factories.length === scoped.length ? `${scoped.length} fabrika` : `${factories.length} od ${scoped.length} fabrika`;
  const emptyText = scoped.length ? 'Nijedna fabrika ne odgovara filterima.'
    : mineOnly ? 'Tvoje države još nemaju fabriku. Fabrika se gradi u dosijeu grada.' : 'Fabrike se grade u dosijeu grada.';

  return (
    <WorldDirectoryDesk title={mineOnly ? 'Moje fabrike' : 'Fabrike'} scope={mineOnly ? 'Fabrike tvojih država' : 'Fabrike svih država'}
      facts={summaryFacts(factories)} tour="page-factories" restoreKey={params.get('entry')}
      actions={canScope ? <ScopeSwitch label="Opseg fabrika" mineOnly={mineOnly} onChange={setScope} mineLabel="Moje" allLabel="Sve" mineCount={ownCount} allCount={allCount} /> : null}
      toolbar={(
        <div className="ks-world-directory-filters">
          <input type="search" aria-label="Pretraga fabrika" placeholder="Fabrika, grad ili država" value={query} onChange={(event) => setParam('q', event.target.value)} />
          <select value={stateFilter} aria-label="Filter po državi" onChange={(event) => setParam('state', event.target.value)}>
            <option value="">{mineOnly ? 'Sve moje države' : 'Sve države'}</option>
            {states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
          </select>
          <span role="status">{countLabel}</span>
        </div>
      )}
      list={(
        <SimulationFactoriesTable simulationId={simulationId} factories={factories} returnTo={(factory) => returnTo(factory.id)}
          selection={{ id: selected?.id, onChange: (id) => setParam('entry', id) }} emptyText={emptyText}
          emptyAction={hasFilter ? <ResetWorldFilters onClick={clear} />
            : mineOnly && allCount ? <GameButton size="small" onClick={() => setScope(false)}>Prikaži sve</GameButton> : null} />
      )}
      detail={<FactoryPreview factory={selected} simulationId={simulationId} returnTo={returnTo} />} />
  );
}

export default WorldFactoriesDesk;
