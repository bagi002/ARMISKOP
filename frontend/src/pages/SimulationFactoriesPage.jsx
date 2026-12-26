import { useMemo } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import WorldFactoriesDesk from '../components/world/WorldFactoriesDesk';
import { useParams, useSearchParams } from 'react-router-dom';
import { clearEducationFilters, resolveEducationScope, withEducationFilterParam, withParam } from '../utils/educationDirectoryUi';
import { filterFactories } from '../utils/factoryDirectoryUi';
import { screenRecords } from '../utils/screenRecords';
import { LoadingState, GameButton } from '../components/ui';
import LoadFailureState from '../components/LoadFailureState';
import useRetryableRecord from '../hooks/useRetryableRecord';

const EMPTY_LIST = [];

function FactoriesWorkspace({ simulationId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, error, isLoading, reload } = useRetryableRecord(screenRecords.factories(simulationId));
  const query = searchParams.get('q') ?? '';
  const stateFilter = searchParams.get('state') ?? '';

  const { ownsState, usesSeats, canUseGmTools, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const canScope = usesSeats && !canUseGmTools;
  const mineOnly = canScope && resolveEducationScope(searchParams, 'factories', { usesSeats, canUseGmTools }) === 'mine';
  const all = record?.factories ?? EMPTY_LIST;
  const own = useMemo(() => (canScope ? all.filter((factory) => ownsState(factory.stateId)) : EMPTY_LIST), [all, canScope, ownsState]);
  const scoped = mineOnly ? own : all;
  const factories = useMemo(
    () => filterFactories(scoped, { states: record?.states, stateFilter, query }), [scoped, record, stateFilter, query]
  );

  if (error || loadError) {
    return (
      <LoadFailureState error={error || loadError} texts={{ failed: { title: 'Fabrike nisu učitane' } }} onRetry={error ? reload : reloadOwnership} isRetrying={isLoading}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }

  if (!record || seatLoading) {
    return <LoadingState message="Učitavanje fabrika…" />;
  }

  const update = (change) => setSearchParams(change, { replace: true });
  const states = mineOnly ? record.states.filter((state) => ownsState(state.id) || String(state.id) === stateFilter) : record.states;
  return (
    <WorldFactoriesDesk simulationId={simulationId} scoped={scoped} factories={factories} ownCount={own.length} allCount={all.length}
      states={states} params={searchParams} canScope={canScope} mineOnly={mineOnly}
      setParam={(key, value) => update((current) => withEducationFilterParam(current, 'factories', key, value, mineOnly))}
      clear={() => update((current) => clearEducationFilters(current, 'factories'))}
      setScope={(onlyMine) => update((current) => withParam(withParam(current, 'scope', onlyMine ? 'mine' : 'all'), 'state', ''))} />
  );
}

function SimulationFactoriesPage() {
  const { simulationId } = useParams();
  return <WorldDirectoryScope><FactoriesWorkspace key={simulationId} simulationId={simulationId} /></WorldDirectoryScope>;
}

export default SimulationFactoriesPage;
