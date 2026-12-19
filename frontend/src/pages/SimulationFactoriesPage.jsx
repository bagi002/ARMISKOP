import { useEffect, useMemo, useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { withParam } from '../utils/engineerFilters';
import { fetchSimulationFactories } from '../api/simulationEconomyApi';
import { ErrorState, LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../components/ui';
import SimulationFactoriesTable from '../components/SimulationFactoriesTable';
import { formatEur, formatPopulation, formatXp, statePath } from '../utils/cityEconomyUi';
import { matchesStateFilter, resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

function matchesQuery(factory, query) {
  return !query || [factory.name, factory.cityName, factory.stateName]
    .some((value) => String(value ?? '').toLocaleLowerCase('sr').includes(query));
}

function FactoriesSummary({ summary }) {
  return (
    <div className="dossier-tiles">
      <StatTile label="Fabrike" value={String(summary.factoryCount)} hint={`ukupno ${summary.levelTotal} nivoa`} />
      <StatTile label="Radnici" value={formatPopulation(summary.workers)} hint={`od ${formatPopulation(summary.capacity)} radnih mjesta`} />
      <StatTile label="Profit po potezu" value={formatEur(summary.profit)} hint="procjena za sledeci potez" tone="green" />
      <StatTile label="Gubitak XP po potezu" value={formatXp(summary.xpDecay)}
        hint={summary.decliningCount > 0 ? `${summary.decliningCount} fabrika pada nivo` : 'nijedna fabrika ne pada nivo'}
        tone={summary.decliningCount > 0 ? 'red' : 'neutral'} trend={summary.decliningCount > 0 ? 'down' : undefined} />
    </div>
  );
}

function SimulationFactoriesPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const { pathname, search } = useLocation();
  const query = searchParams.get('q') ?? '';
  const stateFilter = searchParams.get('state') ?? '';

  useEffect(() => {
    let isActive = true;
    fetchSimulationFactories(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  const factories = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('sr');
    const stateIds = resolveStateFilterIds(record?.states, stateFilter);
    return (record?.factories ?? []).filter((factory) => (
      matchesStateFilter(stateIds, factory.stateId) && matchesQuery(factory, normalizedQuery)
    ));
  }, [record, query, stateFilter]);

  if (error) {
    return (
      <ErrorState title="Fabrike nisu dostupne" message={error}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Ucitavanje fabrika..." />;
  }

  const selectedState = record.states.find((state) => String(state.id) === stateFilter);
  const countLabel = factories.length === record.factories.length ? `${factories.length} fabrika` : `${factories.length} od ${record.factories.length} fabrika`;

  // Fabrike u stilu dosijea (REQ-SW-587): StatTile sazetak i DataTable sa izabranim redom.
  return (
    <div className="dossier-page" data-tour="page-factories">
      <SectionHeader eyebrow="Registar" title="Fabrike" as="h1"
        description="Sve fabrike svih drzava. Klik bira fabriku, drugi klik (ili Enter) otvara njen grad (ulaganje XP poena)." />
      <FactoriesSummary summary={record.summary} />
      <GamePanel chamfered={false} className="dossier-table-panel">
        <div className="dossier-toolbar">
          <input type="search" className="dossier-search" value={query} onChange={(event) => setSearchParams((current) => withParam(current, 'q', event.target.value), { replace: true })}
            placeholder="Pretrazi po fabrici, gradu ili drzavi" aria-label="Pretraga fabrika" />
          <select className="dossier-select" value={stateFilter} aria-label="Filter po drzavi"
            onChange={(event) => setSearchParams((current) => withParam(current, 'state', event.target.value))}>
            <option value="">Sve drzave</option>
            {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
          </select>
          {selectedState ? <GameButton variant="ghost" size="small" to={statePath(simulationId, selectedState.id)}>Stranica drzave</GameButton> : null}
          <span className="dossier-count" role="status">{countLabel}</span>
        </div>
        <SimulationFactoriesTable
          simulationId={simulationId}
          factories={factories} returnTo={pathname + search}
          emptyText={record.factories.length === 0 ? 'U partiji jos nema fabrika. Fabrike se grade na stranici grada.' : 'Nijedna fabrika ne odgovara pretrazi.'}
        />
      </GamePanel>
    </div>
  );
}

export default SimulationFactoriesPage;
