import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationUniversities } from '../api/simulationEducationApi';
import HeroKpiStrip from '../components/HeroKpiStrip';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import UniversitiesFiltersBar from '../components/education/UniversitiesFiltersBar';
import UniversitiesWorldTable from '../components/education/UniversitiesWorldTable';
import UniversityWorldCards from '../components/education/UniversityWorldCards';
import { formatEur } from '../utils/cityEconomyUi';
import { describeGraduateRate } from '../utils/educationUi';
import { withParam } from '../utils/engineerFilters';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';
import { resolveStateFilterIds } from '../utils/stateFilterUi';
import { countByProfile, filterUniversities, readUniversityFilters } from '../utils/universityWorldFilters';

function useSimulationUniversities(simulationId) {
  const [state, setState] = useState({ simulationId: '', record: null, error: '' });
  useEffect(() => {
    let isActive = true;
    fetchSimulationUniversities(simulationId)
      .then((record) => isActive && setState({ simulationId, record, error: '' }))
      .catch((error) => isActive && setState({ simulationId, record: null, error: error.message }));
    return () => {
      isActive = false;
    };
  }, [simulationId]);
  return state.simulationId === simulationId ? state : { record: null, error: '' };
}

function UniversitiesSummary({ summary }) {
  const kpis = [
    {
      key: 'count',
      label: 'Univerziteti',
      value: summary.count,
      hint: summary.closedCount > 0 ? `${summary.closedCount} zatvoreno (okupacija)` : `najvisi nivo ${summary.topLevel}`,
      hintTone: summary.closedCount > 0 ? 'warn' : ''
    },
    { key: 'graduates', label: 'Diplomci / potez', value: describeGraduateRate(summary.expectedGraduates) },
    { key: 'active', label: 'Aktivni diplomci', value: summary.activeGraduates, hint: 'inzenjeri jos u karijeri' },
    { key: 'upkeep', label: 'Odrzavanje / potez', value: `−${formatEur(summary.upkeepPerTurn)}`, tone: 'negative' }
  ];
  return <section className="panel-card education-kpis"><HeroKpiStrip kpis={kpis} /></section>;
}

function SimulationUniversitiesPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const { record, error } = useSimulationUniversities(simulationId);
  const filters = readUniversityFilters(searchParams);
  const setParam = (key, value) => setSearchParams((current) => withParam(current, key, value), { replace: true });
  const all = record?.universities ?? [];
  const stateIds = useMemo(() => resolveStateFilterIds(record?.states, searchParams.get('state') ?? ''), [record, searchParams]);
  const universities = useMemo(
    () => filterUniversities(all, { ...readUniversityFilters(searchParams), stateIds, query }),
    [all, searchParams, stateIds, query]
  );
  const profileCounts = useMemo(
    () => countByProfile(all, { stateIds, query }),
    [all, stateIds, query]
  );

  if (error) {
    return (
      <section className="panel-card">
        <h1>Univerziteti nisu dostupni</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje univerziteta...</p></section>;
  }

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="universities" />
      <div className="simulation-main-content city-page universities-world-page">
        <PageHero
          title="Univerziteti"
          crumbs={buildSimulationCrumbs(simulationId, record.simulation.name, 'universities')}
          description={`Svi univerziteti sveta u potezu ${record.turnNumber}. Izaberi univerzitet da otvoris njegov grad.`}
        />
        <UniversitiesSummary summary={record.summary} />
        <section className="panel-card education-directory">
          {all.length === 0 ? (
            <p className="education-empty-note muted-text">
              Jos nijedna drzava nema univerzitet. Univerzitet se gradi na kartici "Univerziteti" stranice grada.
            </p>
          ) : (
            <>
              <UniversitiesFiltersBar
                filters={filters}
                profileCounts={profileCounts}
                states={record.states}
                query={query}
                onQueryChange={setQuery}
                onChange={setParam}
                shownCount={universities.length}
                totalCount={all.length}
              />
              {universities.length === 0 ? (
                <p className="education-empty-note muted-text">Nijedan univerzitet ne odgovara filterima.</p>
              ) : filters.view === 'table' ? (
                <UniversitiesWorldTable
                  simulationId={simulationId}
                  universities={universities}
                  sort={filters.sort}
                  onSort={(key) => setParam('sort', key === 'level' ? '' : key)}
                />
              ) : (
                <UniversityWorldCards simulationId={simulationId} universities={universities} />
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default SimulationUniversitiesPage;
