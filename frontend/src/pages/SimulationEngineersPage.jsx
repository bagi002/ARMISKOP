import { useCallback, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import EngineerCardsGrid from '../components/education/EngineerCardsGrid';
import EngineerDetailPanel from '../components/education/EngineerDetailPanel';
import EngineerFiltersBar from '../components/education/EngineerFiltersBar';
import EngineersOverview from '../components/education/EngineersOverview';
import EngineersTable from '../components/education/EngineersTable';
import { useEngineerDetail, useSimulationEngineers } from '../hooks/useSimulationEngineers';
import { filterEngineers, readEngineerFilters, withParam } from '../utils/engineerFilters';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';
import { resolveStateFilterIds } from '../utils/stateFilterUi';

function EngineersEmptyState({ simulationId }) {
  return (
    <div className="engineers-empty">
      <span className="engineers-empty-icon" aria-hidden="true">🎓</span>
      <h2>Jos nema inzenjera</h2>
      <p className="muted-text">
        Inzenjere skoluju univerziteti. Izgradi univerzitet na stranici grada: vec od prvog nivoa povremeno daje diplomca,
        a vise nivoa znaci vise inzenjera i visi pocetni nivo.
      </p>
      <Link to={`/simulations/${simulationId}/cities`} className="button primary">Izaberi grad</Link>
    </div>
  );
}

function SimulationEngineersPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const { record, error } = useSimulationEngineers(simulationId);
  const filters = readEngineerFilters(searchParams);
  const detail = useEngineerDetail(simulationId, filters.engineerId);
  const setParam = useCallback(
    (key, value) => setSearchParams((current) => withParam(current, key, value), { replace: key !== 'engineer' }),
    [setSearchParams]
  );
  const closeDetail = useCallback(() => setParam('engineer', ''), [setParam]);

  const engineers = useMemo(
    () => filterEngineers(record?.engineers ?? [], {
      ...readEngineerFilters(searchParams),
      stateIds: resolveStateFilterIds(record?.states, searchParams.get('state') ?? ''),
      query
    }),
    [record, query, searchParams]
  );

  if (error) {
    return (
      <section className="panel-card">
        <h1>Inzenjeri nisu dostupni</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje inzenjera...</p></section>;
  }

  const List = filters.view === 'cards' ? EngineerCardsGrid : EngineersTable;

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="engineers" />
      <div className={`simulation-main-content city-page engineers-page ${filters.engineerId ? 'with-detail' : ''}`}>
        <PageHero
          title="Inzenjeri"
          crumbs={buildSimulationCrumbs(simulationId, record.simulation.name, 'engineers')}
          description={`Svi inzenjeri sveta u potezu ${record.turnNumber}. Izaberi inzenjera za karijeru i doprinos fabrici.`}
        />
        <EngineersOverview summary={record.summary} flows={record.flows} />
        <div className="engineers-workspace">
          <section className="panel-card education-directory">
            {record.engineers.length === 0 ? <EngineersEmptyState simulationId={simulationId} /> : (
              <>
                <EngineerFiltersBar
                  filters={filters}
                  skills={record.skills}
                  bySkill={record.summary.bySkill}
                  states={record.states}
                  perks={record.perks ?? []}
                  query={query}
                  onQueryChange={setQuery}
                  onChange={setParam}
                  shownCount={engineers.length}
                  totalCount={record.engineers.length}
                />
                {engineers.length > 0
                  ? <List simulationId={simulationId} engineers={engineers} selectedId={filters.engineerId} onSelect={(id) => setParam('engineer', id)} />
                  : <p className="education-empty-note muted-text">Nijedan inzenjer ne odgovara filterima.</p>}
              </>
            )}
          </section>
          {filters.engineerId ? (
            <EngineerDetailPanel
              simulationId={simulationId}
              engineer={detail.engineer}
              error={detail.error}
              isLoading={detail.isLoading}
              onClose={closeDetail}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default SimulationEngineersPage;
