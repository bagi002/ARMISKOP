import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import WorldCitiesDesk from '../components/world/WorldCitiesDesk';
import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { screenRecords } from '../utils/screenRecords';
import { matchesDirectoryQuery } from '../utils/atlasDirectoryUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { LoadingState, GameButton } from '../components/ui';
import LoadFailureState from '../components/LoadFailureState';
import useRetryableRecord from '../hooks/useRetryableRecord';
import { matchesStateFilter, resolveStateFilterIds } from '../utils/stateFilterUi';

function CitiesWorkspace({ simulationId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ownsCityState, usesSeats, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const { record, error, isLoading, reload } = useRetryableRecord(screenRecords.cities(simulationId));
  const query = searchParams.get('q') ?? '';
  const stateFilter = searchParams.get('state') ?? '';
  const mineOnly = searchParams.get('mine') === '1' && usesSeats;

  const cities = useMemo(() => {
    const stateIds = resolveStateFilterIds(record?.states, stateFilter);
    return (record?.cities ?? []).filter((city) => (
      (!mineOnly || ownsCityState(city.stateId))
      && matchesStateFilter(stateIds, city.stateId)
      && matchesDirectoryQuery(query, city.name, city.stateName)
    ));
  }, [record, query, stateFilter, mineOnly, ownsCityState]);

  if (error || loadError) {
    return (
      <LoadFailureState error={error || loadError} texts={{ failed: { title: 'Gradovi nisu učitani' } }} onRetry={error ? reload : reloadOwnership} isRetrying={isLoading}
        action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
    );
  }

  if (!record || seatLoading) {
    return <LoadingState message="Učitavanje gradova…" />;
  }

  const totalForScope = mineOnly
    ? (record.cities ?? []).filter((city) => ownsCityState(city.stateId)).length
    : record.cities.length;
  const countLabel = cities.length === totalForScope ? `${cities.length} gradova` : `${cities.length} od ${totalForScope} gradova`;

  const setMineFilter = (onlyMine) => {
    const next = new URLSearchParams(searchParams);
    if (onlyMine) {
      next.set('mine', '1');
      if (!mineOnly) next.set('desk', 'world');
    } else {
      next.delete('mine');
      next.delete('desk');
    }
    setSearchParams(next, { replace: true });
  };

  return (
    <WorldCitiesDesk simulationId={simulationId} record={record} cities={cities} params={searchParams} setParams={setSearchParams}
      usesSeats={usesSeats} mineOnly={mineOnly} setMineFilter={setMineFilter} countLabel={countLabel} />
  );
}

function SimulationCitiesPage() {
  const { simulationId } = useParams();
  return <WorldDirectoryScope><CitiesWorkspace key={simulationId} simulationId={simulationId} /></WorldDirectoryScope>;
}

export default SimulationCitiesPage;
