import { useCallback, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, LoadingState, GameButton, GamePanel, SectionHeader } from '../components/ui';
import EngineerCardsGrid from '../components/education/EngineerCardsGrid';
import EngineerDetailPanel from '../components/education/EngineerDetailPanel';
import EngineerFiltersBar from '../components/education/EngineerFiltersBar';
import EngineersOverview from '../components/education/EngineersOverview';
import EngineersTable from '../components/education/EngineersTable';
import { useEngineerDetail, useSimulationEngineers } from '../hooks/useSimulationEngineers';
import { filterEngineers, readEngineerFilters, withParam } from '../utils/engineerFilters';
import { resolveStateFilterIds } from '../utils/stateFilterUi';

function EngineersEmptyState({ simulationId }) {
  return (
    <EmptyState title="Jos nema inzenjera"
      message="Inzenjere skoluju univerziteti. Izgradi univerzitet na stranici grada: vec od prvog nivoa povremeno daje diplomca, a vise nivoa znaci vise inzenjera i visi pocetni nivo."
      action={<GameButton variant="primary" to={`/simulations/${simulationId}/cities`}>Izaberi grad</GameButton>} />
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
      <EmptyState title="Inzenjeri nisu dostupni" message={error}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Ucitavanje inzenjera..." />;
  }

  const List = filters.view === 'cards' ? EngineerCardsGrid : EngineersTable;

  return (
    <div className={`dossier-page engineers-page ${filters.engineerId ? 'with-detail' : ''}`} data-tour="page-engineers">
        <SectionHeader eyebrow={`Obrazovanje · potez ${record.turnNumber}`} title="Inzenjeri" as="h1"
          description="Svi inzenjeri sveta. Izaberi inzenjera za karijeru i doprinos fabrici; klik na zaglavlje sortira tabelu." />
        <EngineersOverview summary={record.summary} flows={record.flows} />
        <div className="engineers-workspace">
          <GamePanel chamfered={false} className="education-directory">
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
                  : <EmptyState title="Nema pogodaka" message="Nijedan inzenjer ne odgovara filterima." />}
              </>
            )}
          </GamePanel>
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
  );
}

export default SimulationEngineersPage;
