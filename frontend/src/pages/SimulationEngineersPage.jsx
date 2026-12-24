import useUiModule from '../hooks/useUiModule';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import { WorldDirectoryDesk } from '../components/world/WorldDirectoryDesk';
import { useCallback, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, GameButton, GamePanel, ScopeSwitch, SectionHeader } from '../components/ui';
import EducationFilterStatus from '../components/education/EducationFilterStatus';
import EngineerCardsGrid from '../components/education/EngineerCardsGrid';
import EngineerDetailPanel from '../components/education/EngineerDetailPanel';
import EngineerFiltersBar from '../components/education/EngineerFiltersBar';
import EngineersOverview from '../components/education/EngineersOverview';
import EngineersTable from '../components/education/EngineersTable';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useEngineerDetail, useSimulationEngineers } from '../hooks/useSimulationEngineers';
import {
  clearEducationFilters, countEngineersBySkill, describeActiveFilters, educationCountLabel,
  resolveEducationScope, toggleSort, withEducationFilterParam, withParam, withSort
} from '../utils/educationDirectoryUi';
import { STATUS_FILTERS, engineerSortDirection, filterEngineers, readEngineerFilters } from '../utils/engineerFilters';
import { MINISTRIES } from '../utils/governmentEngine';
import { resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

const ENGINEER_NOUNS = ['inženjer', 'inženjera'];
const EMPTY_LIST = [];

function engineerFilterLabels(filters, record) {
  const state = record.states.find((candidate) => String(candidate.id) === filters.stateId);
  const perk = (record.perks ?? []).find((candidate) => candidate.key === filters.perk);
  const ministry = MINISTRIES.find((candidate) => `ministry:${candidate.key}` === filters.perk);
  return describeActiveFilters([
    { key: 'q', label: 'Pretraga', value: filters.query.trim() },
    { key: 'skill', label: 'Vještina', value: record.skills.find((skill) => skill.key === filters.skill)?.label ?? filters.skill },
    { key: 'state', label: 'Država', value: state ? stateFilterLabel(state) : filters.stateId },
    { key: 'place', label: 'Mjesto', value: filters.place ? 'rade u državi' : '' },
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
  const { usesSeats, canUseGmTools, ownsCityState, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const filters = readEngineerFilters(searchParams);
  const canScope = usesSeats && !canUseGmTools;
  const mineOnly = resolveEducationScope(searchParams, 'engineers', { usesSeats, canUseGmTools }) === 'mine';
  const detail = useEngineerDetail(simulationId, filters.engineerId);
  const setParam = useCallback(
    (key, value) => setSearchParams(
      (current) => withEducationFilterParam(current, 'engineers', key, value, mineOnly),
      { replace: key !== 'engineer' }
    ),
    [setSearchParams, mineOnly]
  );
  const update = (change) => setSearchParams(change, { replace: true });
  const setScope = (onlyMine) => update((current) => withParam(current, 'scope', onlyMine ? 'mine' : 'all'));
  const clearFilters = () => update((current) => clearEducationFilters(current, 'engineers'));
  const closeDetail = useCallback(() => setParam('engineer', ''), [setParam]);

  const all = record?.engineers ?? EMPTY_LIST;
  const states = record?.states ?? EMPTY_LIST;
  const ownEngineers = useMemo(
    () => all.filter((engineer) => ownsCityState(engineer.workStateId) || ownsCityState(engineer.homeStateId)),
    [all, ownsCityState]
  );
  const scoped = mineOnly ? ownEngineers : all;
  const bySkill = useMemo(
    () => (mineOnly ? countEngineersBySkill(scoped) : (record?.summary?.bySkill ?? {})),
    [mineOnly, scoped, record]
  );
  const filterStates = useMemo(
    () => (mineOnly ? states.filter((state) => ownsCityState(state.id) || String(state.id) === filters.stateId) : states),
    [mineOnly, states, ownsCityState, filters.stateId]
  );
  const engineers = useMemo(
    () => filterEngineers(scoped, {
      ...readEngineerFilters(searchParams),
      stateIds: resolveStateFilterIds(record?.states, searchParams.get('state') ?? '')
    }),
    [scoped, record, searchParams]
  );

  if (error || loadError) {
    return (
      <ErrorState title="Inženjeri nisu učitani" message={error || loadError} onRetry={error ? reload : reloadOwnership}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }

  if (!record || seatLoading) {
    return <LoadingState message="Učitavanje inženjera…" />;
  }

  const List = filters.view === 'cards' ? EngineerCardsGrid : EngineersTable;
  const sortBy = (sortKey) => update((current) => toggleSort(current, {
    sortKey, currentSort: filters.sort, currentDirection: filters.direction, defaultSort: 'level', defaultDirectionOf: engineerSortDirection
  }));
  const universitiesPath = `/simulations/${simulationId}/universities${filters.stateId ? `?state=${filters.stateId}` : ''}`;
  const scopeSwitch = canScope ? (
    <ScopeSwitch label="Opseg inženjera" mineOnly={mineOnly} onChange={setScope} mineCount={ownEngineers.length} allCount={all.length} />
  ) : null;
  const actions = (
    <>
      {scopeSwitch}
      <GameButton size={desk ? 'small' : undefined} variant={desk ? undefined : 'ghost'} to={universitiesPath}>Univerziteti</GameButton>
    </>
  );
  const noOwn = mineOnly && scoped.length === 0 && all.length > 0 ? (
    <EmptyState title="Nemaš nijednog inženjera" announce
      message="Tvoje države trenutno nemaju nijednog inženjera. Inženjere školuju univerziteti, ili možeš prikazati inženjere svih država."
      action={<GameButton size={desk ? 'small' : undefined} variant="primary" onClick={() => setScope(false)}>Prikaži sve</GameButton>} />
  ) : null;
  const title = mineOnly ? 'Moji inženjeri' : 'Inženjeri';
  const scopeNote = `${mineOnly ? 'Tvoje države' : 'Obrazovanje'} · potez ${record.turnNumber}`;

  const toolbar = (
    <>
      <EngineerFiltersBar filters={filters} skills={record.skills} bySkill={bySkill} states={filterStates}
        perks={record.perks ?? []} totalCount={scoped.length} onChange={setParam}
        onSortChange={(sort) => update((current) => withSort(current, sort, 'level'))} />
      <EducationFilterStatus countLabel={educationCountLabel(engineers.length, scoped.length, ENGINEER_NOUNS)}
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
  const body = all.length === 0 ? <EngineersEmptyState simulationId={simulationId} /> : noOwn ?? list;

  if (desk) return (
    <WorldDirectoryDesk title={title} scope={scopeNote} actions={actions} tour="page-engineers" restoreKey={filters.engineerId}
      toolbar={scoped.length ? toolbar : null} list={body} detail={preview}
      footer={<details className="ks-world-directory-extra"><summary>Pregled karijera</summary>
        <EngineersOverview summary={record.summary} flows={record.flows} />
      </details>} />
  );

  return (
    <div className={`dossier-page engineers-page ${filters.engineerId ? 'with-detail' : ''}`} data-tour="page-engineers">
      <SectionHeader eyebrow={scopeNote} title={title} as="h1"
        description={mineOnly
          ? 'Inženjeri tvojih država (zaposleni i državljani). Izaberi inženjera za karijeru i doprinos fabrici.'
          : 'Svi inženjeri u partiji. Izaberi inženjera za karijeru i doprinos fabrici; filteri i sortiranje ostaju u adresi.'}
        actions={actions} />
      <EngineersOverview summary={record.summary} flows={record.flows} />
      <div className="engineers-workspace">
        <GamePanel chamfered={false} className="education-directory">
          {all.length === 0 ? <EngineersEmptyState simulationId={simulationId} /> : noOwn ?? (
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
