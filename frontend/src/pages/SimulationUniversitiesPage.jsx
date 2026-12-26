import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import WorldUniversitiesDesk from '../components/world/WorldUniversitiesDesk';
import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, GameButton, ScopeSwitch } from '../components/ui';
import EducationFilterStatus from '../components/education/EducationFilterStatus';
import UniversitiesFiltersBar from '../components/education/UniversitiesFiltersBar';
import { useSimulationUniversities } from '../hooks/useSimulationUniversities';
import { useMultiplayer } from '../context/MultiplayerContext';
import {
  clearEducationFilters, describeActiveFilters, educationCountLabel, resolveEducationScope,
  toggleSort, withEducationFilterParam, withParam, withSort
} from '../utils/educationDirectoryUi';
import { profileLabel } from '../utils/educationUi';
import { resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';
import { countByProfile, filterUniversities, readUniversityFilters, universitySortDirection } from '../utils/universityWorldFilters';

const UNIVERSITY_NOUNS = ['univerzitet', 'univerziteta'];
const EMPTY_LIST = [];

function universityFilterLabels(filters, states) {
  const state = states.find((candidate) => String(candidate.id) === filters.stateId);
  return describeActiveFilters([
    { key: 'q', label: 'Pretraga', value: filters.query.trim() },
    { key: 'state', label: 'Država', value: state ? stateFilterLabel(state) : filters.stateId },
    { key: 'profile', label: 'Profil', value: filters.profile ? profileLabel(filters.profile) : '' }
  ]);
}

function UniversitiesWorkspace({ simulationId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, error, reload } = useSimulationUniversities(simulationId);
  const { usesSeats, canUseGmTools, ownsCityState, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const filters = readUniversityFilters(searchParams);
  const canScope = usesSeats && !canUseGmTools;
  const mineOnly = resolveEducationScope(searchParams, 'universities', { usesSeats, canUseGmTools }) === 'mine';
  const update = (change) => setSearchParams(change, { replace: true });
  const setParam = (key, value) => update((current) => withEducationFilterParam(current, 'universities', key, value, mineOnly));
  const setScope = (onlyMine) => update((current) => withParam(current, 'scope', onlyMine ? 'mine' : 'all'));
  const clearFilters = () => update((current) => clearEducationFilters(current, 'universities'));
  const all = record?.universities ?? EMPTY_LIST;
  const states = record?.states ?? EMPTY_LIST;
  const ownUniversities = useMemo(() => all.filter((university) => ownsCityState(university.stateId)), [all, ownsCityState]);
  const scoped = mineOnly ? ownUniversities : all;
  const filterStates = useMemo(
    () => (mineOnly ? states.filter((state) => ownsCityState(state.id) || String(state.id) === filters.stateId) : states),
    [mineOnly, states, ownsCityState, filters.stateId]
  );
  const stateIds = useMemo(() => resolveStateFilterIds(record?.states, filters.stateId), [record, filters.stateId]);
  const universities = useMemo(
    () => filterUniversities(scoped, { ...readUniversityFilters(searchParams), stateIds }),
    [scoped, searchParams, stateIds]
  );
  const profileCounts = useMemo(() => countByProfile(scoped, { stateIds, query: filters.query }), [scoped, stateIds, filters.query]);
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
  const scopeSwitch = canScope ? (
    <ScopeSwitch label="Opseg univerziteta" mineOnly={mineOnly} onChange={setScope} mineCount={ownUniversities.length} allCount={all.length} />
  ) : null;
  const actions = (
    <>
      {scopeSwitch}
      <GameButton size="small" to={engineersPath}>Inženjeri</GameButton>
    </>
  );
  const noOwnState = mineOnly && scoped.length === 0 && all.length > 0 ? {
    title: 'Nemaš nijedan univerzitet',
    message: 'Tvoje države još nemaju izgrađen univerzitet. Izgradi ga u dosijeu grada ili prikaži univerzitete svih država.',
    action: <GameButton size="small" variant="primary" onClick={() => setScope(false)}>Prikaži sve</GameButton>
  } : null;
  const title = mineOnly ? 'Moji univerziteti' : 'Univerziteti';
  const scopeNote = `${mineOnly ? 'Tvoje države' : 'Obrazovanje'} · potez ${record.turnNumber}`;

  const toolbar = (
    <>
      <UniversitiesFiltersBar filters={filters} profileCounts={profileCounts} states={filterStates}
        onChange={setParam} onSortChange={(sort) => update((current) => withSort(current, sort, 'level'))} />
      <EducationFilterStatus countLabel={educationCountLabel(universities.length, scoped.length, UNIVERSITY_NOUNS)}
        activeFilters={activeFilters} onClear={clearFilters} />
    </>
  );
  return (
    <WorldUniversitiesDesk simulationId={simulationId} universities={universities} total={scoped.length} filters={filters}
      params={searchParams} setParam={setParam} sortBy={sortBy} toolbar={scoped.length ? toolbar : null}
      title={title} scope={scopeNote} onClear={clearFilters} actions={actions} emptyState={noOwnState} />
  );
}

function SimulationUniversitiesPage() {
  const { simulationId } = useParams();
  return <WorldDirectoryScope><UniversitiesWorkspace key={simulationId} simulationId={simulationId} /></WorldDirectoryScope>;
}

export default SimulationUniversitiesPage;
