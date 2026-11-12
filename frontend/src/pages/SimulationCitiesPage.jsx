import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationEconomy } from '../api/simulationEconomyApi';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import SimulationCitiesTable from '../components/SimulationCitiesTable';
import { formatPercent, formatPopulation, statePath } from '../utils/cityEconomyUi';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';
import { matchesStateFilter, resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

function matchesQuery(city, query) {
  return !query
    || city.name.toLocaleLowerCase('sr').includes(query)
    || String(city.stateName ?? '').toLocaleLowerCase('sr').includes(query);
}

function SimulationCitiesPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const stateFilter = searchParams.get('state') ?? '';

  useEffect(() => {
    let isActive = true;
    fetchSimulationEconomy(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  const cities = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('sr');
    const stateIds = resolveStateFilterIds(record?.states, stateFilter);
    return (record?.cities ?? []).filter((city) => (
      matchesStateFilter(stateIds, city.stateId) && matchesQuery(city, normalizedQuery)
    ));
  }, [record, query, stateFilter]);

  if (error) {
    return (
      <section className="panel-card">
        <h1>Gradovi nisu dostupni</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje gradova...</p></section>;
  }

  const selectedState = record.states.find((state) => String(state.id) === stateFilter);

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="cities" />
      <div className="simulation-main-content">
        <PageHero
          title="Gradovi"
          crumbs={buildSimulationCrumbs(simulationId, record.simulation.name, 'cities')}
          description={`${record.world.cityCount} gradova · ${formatPopulation(record.world.population)} stanovnika · nezaposlenost ${formatPercent(record.world.unemploymentPercent)}. Klik na grad otvara upravljanje gradom, a klik na drzavu stranicu drzave.`}
        />
        {!record.simulation.hasMap ? (
          <section className="panel-card map-empty-state">
            <h2>Simulacija jos nema mapu</h2>
            <p className="muted-text">Gradovi se postavljaju na mapu. Napravi mapu i gradovi ce se automatski generisati.</p>
            <Link to={`/simulations/${simulationId}/map`} className="button primary">Idi na mapu</Link>
          </section>
        ) : (
          <section className="panel-card economy-card">
            <div className="economy-toolbar">
              <div className="economy-filters">
                <input
                  type="search"
                  className="economy-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Pretrazi po imenu grada ili drzave"
                  aria-label="Pretraga gradova"
                />
                <select
                  value={stateFilter}
                  aria-label="Filter po drzavi"
                  onChange={(event) => setSearchParams(event.target.value ? { state: event.target.value } : {})}
                >
                  <option value="">Sve drzave</option>
                  {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
                </select>
                {selectedState ? (
                  <Link to={statePath(simulationId, selectedState.id)} className="button ghost">Stranica drzave</Link>
                ) : null}
              </div>
              <span className="muted-text">
                {cities.length === record.cities.length ? `${cities.length} gradova` : `${cities.length} od ${record.cities.length} gradova`}
              </span>
            </div>
            <SimulationCitiesTable simulationId={simulationId} cities={cities} emptyText="Nijedan grad ne odgovara pretrazi." />
          </section>
        )}
      </div>
    </div>
  );
}

export default SimulationCitiesPage;
