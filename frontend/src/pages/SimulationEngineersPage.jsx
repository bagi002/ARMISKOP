import useUiModule from '../hooks/useUiModule';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import { WorldDirectoryDesk } from '../components/world/WorldDirectoryDesk';
import { useCallback, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, GameButton, GamePanel, SectionHeader } from '../components/ui';
import EducationFilterStatus from '../components/education/EducationFilterStatus';
import EngineerCardsGrid from '../components/education/EngineerCardsGrid';
import EngineerDetailPanel from '../components/education/EngineerDetailPanel';
import EngineerFiltersBar from '../components/education/EngineerFiltersBar';
import EngineersOverview from '../components/education/EngineersOverview';
import EngineersTable from '../components/education/EngineersTable';
import { useEngineerDetail, useSimulationEngineers } from '../hooks/useSimulationEngineers';
import {
  clearEducationFilters, describeActiveFilters, educationCountLabel, toggleSort, withParam, withSort
} from '../utils/educationDirectoryUi';
import { STATUS_FILTERS, engineerSortDirection, filterEngineers, readEngineerFilters } from '../utils/engineerFilters';
import { MINISTRIES } from '../utils/governmentEngine';
import { resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

const ENGINEER_NOUNS = ['inženjer', 'inženjera'];

function engineerFilterLabels(filters, record) {
  const state = record.states.find((candidate) => String(candidate.id) === filters.stateId);
  const perk = (record.perks ?? []).find((candidate) => candidate.key === filters.perk);
  const ministry = MINISTRIES.find((candidate) => `ministry:${candidate.key}` === filters.perk);
  return describeActiveFilters([
    { key: 'q', label: 'Pretraga', value: filters.query.trim() },
    { key: 'skill', label: 'Vještina', value: record.skills.find((skill) => skill.key === filters.skill)?.label ?? filters.skill },
    { key: 'state', label: 'Država', value: state ? stateFilterLabel(state) : filters.stateId },
    { key: 'perk', label: 'Perk', value: perk?.label ?? (ministry ? `svi, ${ministry.short}` : filters.perk) },
    { key: 'status', label: 'Status', value: STATUS_FILTERS.find((option) => option.value === filters.status && option.value)?.label ?? filters.status }
  ]);
}

function EngineersEmptyState({ simulationId }) {
  return (
    <EmptyState title="Još nema inženjera"
      message="Inženjere školuju univerziteti. Izgradi univerzitet u dosijeu grada: već od prvog nivoa povremeno daje diplomca, a viši nivo znači više inženjera i viši početni nivo."
      action={<GameButton variant="primary" to={`/simulations/${simulationId}/universities`}>Otvori univerzitete</GameButton>} />
  );
}

function EngineersWorkspace({ simulationId, desk }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, error, reload } = useSimulationEngineers(simulationId);
  const filters = readEngineerFilters(searchParams);
  const detail = useEngineerDetail(simulationId, filters.engineerId);
  const setParam = useCallback(
    (key, value) => setSearchParams((current) => withParam(current, key, value), { replace: key !== 'engineer' }),
    [setSearchParams]
  );
  const update = (change) => setSearchParams(change, { replace: true });
  const clearFilters = () => update((current) => clearEducationFilters(current, 'engineers'));
  const closeDetail = useCallback(() => setParam('engineer', ''), [setParam]);

  const engineers = useMemo(
    () => filterEngineers(record?.engineers ?? [], {
      ...readEngineerFilters(searchParams),
      stateIds: resolveStateFilterIds(record?.states, searchParams.get('state') ?? '')
    }),
    [record, searchParams]
  );

  if (error) {
    return (
      <ErrorState title="Inženjeri nisu učitani" message={error} onRetry={reload}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Učitavanje inženjera…" />;
  }

  const List = filters.view === 'cards' ? EngineerCardsGrid : EngineersTable;
  const sortBy = (sortKey) => update((current) => toggleSort(current, {
    sortKey, currentSort: filters.sort, currentDirection: filters.direction, defaultSort: 'level', defaultDirectionOf: engineerSortDirection
  }));
  const universitiesPath = `/simulations/${simulationId}/universities${filters.stateId ? `?state=${filters.stateId}` : ''}`;

  const toolbar = (
    <>
      <EngineerFiltersBar filters={filters} skills={record.skills} bySkill={record.summary.bySkill} states={record.states}
        perks={record.perks ?? []} totalCount={record.engineers.length} onChange={setParam}
        onSortChange={(sort) => update((current) => withSort(current, sort, 'level'))} />
      <EducationFilterStatus countLabel={educationCountLabel(engineers.length, record.engineers.length, ENGINEER_NOUNS)}
        activeFilters={engineerFilterLabels(filters, record)} onClear={clearFilters} />
    </>
  );
  const list = engineers.length > 0 ? (
    <List desk={desk} simulationId={simulationId} engineers={engineers} selectedId={filters.engineerId}
      onSelect={(id) => setParam('engineer', id)} sort={filters.sort} direction={filters.direction} onSortChange={sortBy} />
  ) : (
    <EmptyState title="Nema pogodaka" announce
      message="Nijedan inženjer ne odgovara izabranim filterima. Poništi filtere ili promijeni pretragu."
      action={<GameButton onClick={clearFilters}>Poništi filtere</GameButton>} />
  );
  const preview = filters.engineerId ? (
    <EngineerDetailPanel simulationId={simulationId} engineer={detail.engineer} error={detail.error}
      isLoading={detail.isLoading} onClose={closeDetail} />
  ) : null;

  if (desk) return (
    <WorldDirectoryDesk title="Inženjeri" scope={`Obrazovanje · potez ${record.turnNumber}`}
      actions={<GameButton size="small" to={universitiesPath}>Univerziteti</GameButton>} tour="page-engineers" restoreKey={filters.engineerId}
      toolbar={record.engineers.length ? toolbar : null} list={record.engineers.length ? list : <EngineersEmptyState simulationId={simulationId} />}
      detail={preview} footer={<details className="ks-world-directory-extra"><summary>Pregled karijera</summary>
        <EngineersOverview summary={record.summary} flows={record.flows} />
      </details>} />
  );

  return (
    <div className={`dossier-page engineers-page ${filters.engineerId ? 'with-detail' : ''}`} data-tour="page-engineers">
      <SectionHeader eyebrow={`Obrazovanje · potez ${record.turnNumber}`} title="Inženjeri" as="h1"
        description="Svi inženjeri u partiji. Izaberi inženjera za karijeru i doprinos fabrici; filteri i sortiranje ostaju u adresi."
        actions={<GameButton variant="ghost" to={universitiesPath}>Univerziteti</GameButton>} />
      <EngineersOverview summary={record.summary} flows={record.flows} />
      <div className="engineers-workspace">
        <GamePanel chamfered={false} className="education-directory">
          {record.engineers.length === 0 ? <EngineersEmptyState simulationId={simulationId} /> : (
            <>
              {toolbar}
              {list}
            </>
          )}
        </GamePanel>
        {preview}
      </div>
    </div>
  );
}

function SimulationEngineersPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('worldDirectories');
  return <WorldDirectoryScope desk={desk}><EngineersWorkspace key={simulationId} simulationId={simulationId} desk={desk} /></WorldDirectoryScope>;
}

export default SimulationEngineersPage;
