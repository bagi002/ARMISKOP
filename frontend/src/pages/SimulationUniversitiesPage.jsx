import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationUniversities } from '../api/simulationEducationApi';
import { EmptyState, LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../components/ui';
import UniversitiesFiltersBar from '../components/education/UniversitiesFiltersBar';
import UniversitiesWorldTable from '../components/education/UniversitiesWorldTable';
import UniversityWorldCards from '../components/education/UniversityWorldCards';
import { buildUniversityTiles } from '../utils/educationTablesUi';
import { withParam } from '../utils/engineerFilters';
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
  return (
    <div className="dossier-tiles">
      {buildUniversityTiles(summary).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />)}
    </div>
  );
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
      <EmptyState title="Univerziteti nisu dostupni" message={error}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Ucitavanje univerziteta..." />;
  }

  return (
    <div className="dossier-page universities-world-page" data-tour="page-universities">
        <SectionHeader eyebrow={`Obrazovanje · potez ${record.turnNumber}`} title="Univerziteti" as="h1"
          description="Svi univerziteti sveta. Ime univerziteta otvara njegov grad; klik na zaglavlje sortira tabelu." />
        <UniversitiesSummary summary={record.summary} />
        <GamePanel chamfered={false} className="education-directory">
          {all.length === 0 ? (
            <EmptyState
              title="Jos nema univerziteta"
              message='Nijedna drzava nema univerzitet. Univerzitet se gradi na kartici "Univerziteti" stranice grada.'
              action={<GameButton variant="primary" to={`/simulations/${simulationId}/cities`}>Izaberi grad</GameButton>}
            />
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
                <EmptyState title="Nema pogodaka" message="Nijedan univerzitet ne odgovara filterima." />
              ) : filters.view === 'table' ? (
                <UniversitiesWorldTable
                  simulationId={simulationId}
                  universities={universities}
                  sort={filters.sort}
                />
              ) : (
                <UniversityWorldCards simulationId={simulationId} universities={universities} />
              )}
            </>
          )}
        </GamePanel>
    </div>
  );
}

export default SimulationUniversitiesPage;
