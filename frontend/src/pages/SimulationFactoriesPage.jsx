import { useMemo } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';
import useUiModule from '../hooks/useUiModule';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import WorldFactoriesDesk from '../components/world/WorldFactoriesDesk';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { clearEducationFilters, resolveEducationScope, withEducationFilterParam, withParam } from '../utils/educationDirectoryUi';
import { filterFactories } from '../utils/factoryDirectoryUi';
import { fetchSimulationFactories } from '../api/simulationEconomyApi';
import { LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../components/ui';
import SimulationFactoriesTable from '../components/SimulationFactoriesTable';
import LoadFailureState from '../components/LoadFailureState';
import useRetryableRecord from '../hooks/useRetryableRecord';
import { formatEur, formatPopulation, formatXp, statePath } from '../utils/cityEconomyUi';
import { stateFilterLabel } from '../utils/stateFilterUi';

function FactoriesSummary({ summary }) {
  return (
    <div className="dossier-tiles">
      <StatTile label="Fabrike" value={String(summary.factoryCount)} hint={`ukupno ${summary.levelTotal} nivoa`} />
      <StatTile label="Radnici" value={formatPopulation(summary.workers)} hint={`od ${formatPopulation(summary.capacity)} radnih mjesta`} />
      <StatTile label="Profit po potezu" value={formatEur(summary.profit)} hint="procjena za sljedeći potez" tone="green" />
      <StatTile label="Gubitak XP po potezu" value={formatXp(summary.xpDecay)}
        hint={summary.decliningCount > 0 ? `${summary.decliningCount} fabrika pada nivo` : 'nijedna fabrika ne pada nivo'}
        tone={summary.decliningCount > 0 ? 'red' : 'neutral'} trend={summary.decliningCount > 0 ? 'down' : undefined} />
    </div>
  );
}

const EMPTY_LIST = [];

function FactoriesWorkspace({ simulationId, desk }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, error, isLoading, reload } = useRetryableRecord(() => fetchSimulationFactories(simulationId), simulationId);
  const { pathname, search } = useLocation();
  const query = searchParams.get('q') ?? '';
  const stateFilter = searchParams.get('state') ?? '';

  const { ownsState, usesSeats, canUseGmTools, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const canScope = desk && usesSeats && !canUseGmTools;
  const mineOnly = canScope && resolveEducationScope(searchParams, 'factories', { usesSeats, canUseGmTools }) === 'mine';
  const all = record?.factories ?? EMPTY_LIST;
  const own = useMemo(() => (canScope ? all.filter((factory) => ownsState(factory.stateId)) : EMPTY_LIST), [all, canScope, ownsState]);
  const scoped = mineOnly ? own : all;
  const factories = useMemo(
    () => filterFactories(scoped, { states: record?.states, stateFilter, query }), [scoped, record, stateFilter, query]
  );

  if (error || loadError) {
    return (
      <LoadFailureState error={error || loadError} texts={{ failed: { title: 'Fabrike nisu učitane' } }} onRetry={error ? reload : reloadOwnership} isRetrying={isLoading}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }

  if (!record || seatLoading) {
    return <LoadingState message="Učitavanje fabrika…" />;
  }

  if (desk) {
    const update = (change) => setSearchParams(change, { replace: true });
    const states = mineOnly ? record.states.filter((state) => ownsState(state.id) || String(state.id) === stateFilter) : record.states;
    return (
      <WorldFactoriesDesk simulationId={simulationId} scoped={scoped} factories={factories} ownCount={own.length} allCount={all.length}
        states={states} params={searchParams} canScope={canScope} mineOnly={mineOnly}
        setParam={(key, value) => update((current) => withEducationFilterParam(current, 'factories', key, value, mineOnly))}
        clear={() => update((current) => clearEducationFilters(current, 'factories'))}
        setScope={(onlyMine) => update((current) => withParam(withParam(current, 'scope', onlyMine ? 'mine' : 'all'), 'state', ''))} />
    );
  }

  const selectedState = record.states.find((state) => String(state.id) === stateFilter);
  const countLabel = factories.length === record.factories.length ? `${factories.length} fabrika` : `${factories.length} od ${record.factories.length} fabrika`;

  // Fabrike u stilu dosijea (REQ-SW-587): StatTile sazetak i DataTable sa izabranim redom.
  return (
    <div className="dossier-page" data-tour="page-factories">
      <SectionHeader eyebrow="Registar" title="Fabrike" as="h1"
        description="Sve fabrike svih država. Klik bira fabriku, drugi klik (ili Enter) otvara njen grad (ulaganje XP poena)." />
      <FactoriesSummary summary={record.summary} />
      <GamePanel chamfered={false} className="dossier-table-panel">
        <div className="dossier-toolbar">
          <input type="search" className="dossier-search" value={query} onChange={(event) => setSearchParams((current) => withParam(current, 'q', event.target.value), { replace: true })}
            placeholder="Pretraži po fabrici, gradu ili državi…" aria-label="Pretraga fabrika" />
          <select className="dossier-select" value={stateFilter} aria-label="Filter po državi"
            onChange={(event) => setSearchParams((current) => withParam(current, 'state', event.target.value))}>
            <option value="">Sve države</option>
            {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
          </select>
          {selectedState ? <GameButton variant="ghost" size="small" to={statePath(simulationId, selectedState.id)}>Stranica države</GameButton> : null}
          <span className="dossier-count" role="status">{countLabel}</span>
        </div>
        <SimulationFactoriesTable
          simulationId={simulationId}
          factories={factories} returnTo={pathname + search}
          emptyText={record.factories.length === 0 ? 'U partiji još nema fabrika. Fabrike se grade na stranici grada.' : 'Nijedna fabrika ne odgovara pretrazi.'}
        />
      </GamePanel>
    </div>
  );
}

function SimulationFactoriesPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('worldDirectories');
  return <WorldDirectoryScope desk={desk}><FactoriesWorkspace key={simulationId} simulationId={simulationId} desk={desk} /></WorldDirectoryScope>;
}

export default SimulationFactoriesPage;
