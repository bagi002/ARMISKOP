import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationFactories } from '../api/simulationEconomyApi';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import SimulationFactoriesTable from '../components/SimulationFactoriesTable';
import { formatEur, formatPopulation, formatXp, statePath } from '../utils/cityEconomyUi';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';
import { matchesStateFilter, resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

function matchesQuery(factory, query) {
  return !query || [factory.name, factory.cityName, factory.stateName]
    .some((value) => String(value ?? '').toLocaleLowerCase('sr').includes(query));
}

function FactoriesSummary({ summary }) {
  const tiles = [
    { label: 'Fabrike', value: summary.factoryCount, hint: `ukupno ${summary.levelTotal} nivoa` },
    { label: 'Radnici', value: formatPopulation(summary.workers), hint: `od ${formatPopulation(summary.capacity)} radnih mesta` },
    { label: 'Profit po potezu', value: formatEur(summary.profit), hint: 'procena za sledeci potez', tone: 'positive' },
    {
      label: 'Gubitak XP po potezu',
      value: formatXp(summary.xpDecay),
      hint: summary.decliningCount > 0 ? `${summary.decliningCount} fabrika pada nivo` : 'nijedna fabrika ne pada nivo',
      tone: summary.decliningCount > 0 ? 'negative' : ''
    }
  ];
  return (
    <div className="economy-summary-grid city-stats-grid">
      {tiles.map((tile) => (
        <div key={tile.label} className={`economy-summary-tile ${tile.tone ?? ''}`}>
          <span className="muted-text">{tile.label}</span>
          <strong>{tile.value}</strong>
          <span className="muted-text">{tile.hint}</span>
        </div>
      ))}
    </div>
  );
}

function SimulationFactoriesPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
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
      <section className="panel-card">
        <h1>Fabrike nisu dostupne</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje fabrika...</p></section>;
  }

  const selectedState = record.states.find((state) => String(state.id) === stateFilter);

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="factories" />
      <div className="simulation-main-content city-page">
        <PageHero
          title="Fabrike"
          crumbs={buildSimulationCrumbs(simulationId, record.simulation.name, 'factories')}
          description="Sve fabrike svih drzava. Klik na fabriku otvara njen grad (ulaganje XP poena), a klik na drzavu stranicu drzave."
        />
        <FactoriesSummary summary={record.summary} />
        <section className="panel-card economy-card">
          <div className="economy-toolbar">
            <div className="economy-filters">
              <input
                type="search"
                className="economy-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Pretrazi po fabrici, gradu ili drzavi"
                aria-label="Pretraga fabrika"
              />
              <select
                value={stateFilter}
                aria-label="Filter po drzavi"
                onChange={(event) => setSearchParams(event.target.value ? { state: event.target.value } : {})}
              >
                <option value="">Sve drzave</option>
                {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
              </select>
              {selectedState ? <Link to={statePath(simulationId, selectedState.id)} className="button ghost">Stranica drzave</Link> : null}
            </div>
            <span className="muted-text">
              {factories.length === record.factories.length ? `${factories.length} fabrika` : `${factories.length} od ${record.factories.length} fabrika`}
            </span>
          </div>
          <SimulationFactoriesTable
            simulationId={simulationId}
            factories={factories}
            emptyText={record.factories.length === 0 ? 'U simulaciji jos nema fabrika. Fabrike se grade na stranici grada.' : 'Nijedna fabrika ne odgovara pretrazi.'}
          />
        </section>
      </div>
    </div>
  );
}

export default SimulationFactoriesPage;
