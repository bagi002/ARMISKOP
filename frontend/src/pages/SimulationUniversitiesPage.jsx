import useUiModule from '../hooks/useUiModule';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import WorldUniversitiesDesk from '../components/world/WorldUniversitiesDesk';
import { useMemo } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../components/ui';
import EducationFilterStatus from '../components/education/EducationFilterStatus';
import UniversitiesFiltersBar from '../components/education/UniversitiesFiltersBar';
import UniversitiesWorldTable from '../components/education/UniversitiesWorldTable';
import UniversityWorldCards from '../components/education/UniversityWorldCards';
import { useSimulationUniversities } from '../hooks/useSimulationUniversities';
import { useMultiplayer } from '../context/MultiplayerContext';
import { buildUniversityTiles } from '../utils/educationTablesUi';
import {
  clearEducationFilters, describeActiveFilters, educationCountLabel, toggleSort, withParam, withSort
} from '../utils/educationDirectoryUi';
import { profileLabel } from '../utils/educationUi';
import { resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';
import { countByProfile, filterUniversities, readUniversityFilters, universitySortDirection } from '../utils/universityWorldFilters';

const UNIVERSITY_NOUNS = ['univerzitet', 'univerziteta'];

function universityFilterLabels(filters, states) {
  const state = states.find((candidate) => String(candidate.id) === filters.stateId);
  return describeActiveFilters([
    { key: 'q', label: 'Pretraga', value: filters.query.trim() },
    { key: 'state', label: 'Država', value: state ? stateFilterLabel(state) : filters.stateId },
    { key: 'profile', label: 'Profil', value: filters.profile ? profileLabel(filters.profile) : '' }
  ]);
}

function UniversitiesWorkspace({ simulationId, desk }) {
  const { pathname, search } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, error, reload } = useSimulationUniversities(simulationId);
  const { usesSeats, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const filters = readUniversityFilters(searchParams);
  const update = (change) => setSearchParams(change, { replace: true });
  const setParam = (key, value) => update((current) => withParam(current, key, value));
  const clearFilters = () => update((current) => clearEducationFilters(current, 'universities'));
  const all = record?.universities ?? [];
  const stateIds = useMemo(() => resolveStateFilterIds(record?.states, filters.stateId), [record, filters.stateId]);
  const universities = useMemo(
    () => filterUniversities(all, { ...readUniversityFilters(searchParams), stateIds }),
    [all, searchParams, stateIds]
  );
  const profileCounts = useMemo(() => countByProfile(all, { stateIds, query: filters.query }), [all, stateIds, filters.query]);
  const engineersPath = `/simulations/${simulationId}/engineers${filters.stateId ? `?state=${filters.stateId}` : ''}`;

  if (error || loadError) {
    return (
      <ErrorState title="Univerziteti nisu učitani" message={error || loadError} onRetry={error ? reload : reloadOwnership}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }

  if (!record || seatLoading) {
    return <LoadingState message="Učitavanje univerziteta…" />;
  }

  const activeFilters = universityFilterLabels(filters, record.states);
  const sortBy = (sortKey) => update((current) => toggleSort(current, {
    sortKey, currentSort: filters.sort, currentDirection: filters.direction, defaultSort: 'level', defaultDirectionOf: universitySortDirection
  }));

  const toolbar = (
    <>
      <UniversitiesFiltersBar filters={filters} profileCounts={profileCounts} states={record.states}
        onChange={setParam} onSortChange={(sort) => update((current) => withSort(current, sort, 'level'))} />
      <EducationFilterStatus countLabel={educationCountLabel(universities.length, all.length, UNIVERSITY_NOUNS)}
        activeFilters={activeFilters} onClear={clearFilters} />
    </>
  );
  if (desk) return (
    <WorldUniversitiesDesk simulationId={simulationId} universities={universities} total={all.length} filters={filters}
      params={searchParams} setParam={setParam} sortBy={sortBy} toolbar={all.length ? toolbar : null}
      scope={`Obrazovanje · potez ${record.turnNumber}`} onClear={clearFilters}
      actions={<GameButton size="small" to={engineersPath}>Inženjeri</GameButton>} />
  );

  return (
    <div className="dossier-page universities-world-page" data-tour="page-universities">
      <SectionHeader eyebrow={`Obrazovanje · potez ${record.turnNumber}`} title="Univerziteti" as="h1"
        description={usesSeats
          ? 'Svi univerziteti u partiji. Svoje otvaraš u dosijeu grada, a povratak čuva filtere; tuđi su u listi za pregled.'
          : 'Svi univerziteti u partiji. Ime otvara univerzitet u dosijeu grada; povratak čuva filtere.'}
        actions={<GameButton variant="ghost" to={engineersPath}>Inženjeri</GameButton>} />
      <div className="dossier-tiles">
        {buildUniversityTiles(record.summary).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />)}
      </div>
      <GamePanel chamfered={false} className="education-directory">
        {all.length === 0 ? (
          <EmptyState
            title="Još nema univerziteta"
            message="Nijedna država još nema univerzitet. Univerzitet se gradi na kartici „Univerziteti“ u dosijeu grada i od prvog nivoa školuje inženjere."
            action={<GameButton variant="primary" to={`/simulations/${simulationId}/cities`}>Izaberi grad</GameButton>}
          />
        ) : (
          <>
            {toolbar}
            {universities.length === 0 ? (
              <EmptyState title="Nema pogodaka" announce
                message="Nijedan univerzitet ne odgovara izabranim filterima. Poništi filtere ili promijeni pretragu."
                action={<GameButton onClick={clearFilters}>Poništi filtere</GameButton>} />
            ) : filters.view === 'table' ? (
              <UniversitiesWorldTable simulationId={simulationId} universities={universities} sort={filters.sort}
                direction={filters.direction} returnTo={pathname + search} onSortChange={sortBy} />
            ) : (
              <UniversityWorldCards simulationId={simulationId} universities={universities} returnTo={pathname + search} />
            )}
          </>
        )}
      </GamePanel>
    </div>
  );
}

function SimulationUniversitiesPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('worldDirectories');
  return <WorldDirectoryScope desk={desk}><UniversitiesWorkspace key={simulationId} simulationId={simulationId} desk={desk} /></WorldDirectoryScope>;
}

export default SimulationUniversitiesPage;
