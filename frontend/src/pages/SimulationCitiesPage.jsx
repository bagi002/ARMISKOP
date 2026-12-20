import useUiModule from '../hooks/useUiModule';
import WorldDirectoryScope from '../components/world/WorldDirectoryScope';
import WorldCitiesDesk from '../components/world/WorldCitiesDesk';
import { useMemo } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationEconomy } from '../api/simulationEconomyApi';
import { CityReturnProvider } from '../context/ConfederationViewContext';
import { matchesDirectoryQuery } from '../utils/atlasDirectoryUi';
import { withParam } from '../utils/engineerFilters';
import { useMultiplayer } from '../context/MultiplayerContext';
import { EmptyState, LoadingState, GameButton, GamePanel, ScopeSwitch, SectionHeader, StatTile } from '../components/ui';
import SimulationCitiesTable from '../components/SimulationCitiesTable';
import LoadFailureState from '../components/LoadFailureState';
import useRetryableRecord from '../hooks/useRetryableRecord';
import { formatPercent, formatPopulation, statePath } from '../utils/cityEconomyUi';
import { matchesStateFilter, resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

function CitiesWorkspace({ simulationId, desk }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const { ownsCityState, usesSeats, isLoading: seatLoading, loadError, reloadOwnership } = useMultiplayer();
  const { record, error, isLoading, reload } = useRetryableRecord(() => fetchSimulationEconomy(simulationId), simulationId);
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

  const selectedState = record.states.find((state) => String(state.id) === stateFilter);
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

  if (desk) return (
    <WorldCitiesDesk simulationId={simulationId} record={record} cities={cities} params={searchParams} setParams={setSearchParams}
      usesSeats={usesSeats} mineOnly={mineOnly} setMineFilter={setMineFilter} countLabel={countLabel} />
  );

  // Gradovi (REQ-SW-587, REQ-SW-632): StatTile + DataTable; ?mine=1 = Moji gradovi.
  return (
    <div className="dossier-page" data-tour="page-cities">
      <SectionHeader
        eyebrow="Registar"
        title={mineOnly ? 'Moji gradovi' : 'Gradovi'}
        as="h1"
        description={mineOnly
          ? 'Gradovi tvojih država. Klik bira grad, drugi klik (ili Enter) otvara upravljanje.'
          : usesSeats
            ? 'Svi gradovi u partiji. Svoje otvaraš; tuđi su u listi za pregled.'
            : 'Klik bira grad, drugi klik (ili Enter) otvara upravljanje gradom; klik na državu otvara njenu stranicu.'}
        actions={usesSeats ? (
          <ScopeSwitch label="Opseg gradova" mineOnly={mineOnly} onChange={setMineFilter} />
        ) : null}
      />
      <div className="dossier-tiles">
        <StatTile label={mineOnly ? 'Moji gradovi' : 'Gradovi'} value={String(totalForScope)} />
        <StatTile label="Stanovnici" value={formatPopulation(record.world.population)} />
        <StatTile label="Nezaposlenost" value={formatPercent(record.world.unemploymentPercent)} />
      </div>
      {!record.simulation.hasMap ? (
        <EmptyState title="Partija još nema mapu" message="Gradovi se postavljaju na mapu. Napravi mapu i gradovi će se automatski generisati."
          action={<GameButton variant="primary" to={`/simulations/${simulationId}/map`}>Idi na mapu</GameButton>} />
      ) : (
        <GamePanel chamfered={false} className="dossier-table-panel">
          <div className="dossier-toolbar">
            <input type="search" className="dossier-search" value={query} onChange={(event) => setSearchParams((current) => withParam(current, 'q', event.target.value), { replace: true })}
              placeholder="Pretraži po imenu grada ili države…" aria-label="Pretraga gradova" />
            <select className="dossier-select" value={stateFilter} aria-label="Filter po državi"
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                if (event.target.value) next.set('state', event.target.value);
                else next.delete('state');
                setSearchParams(next);
              }}>
              <option value="">Sve države</option>
              {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
            </select>
            {selectedState ? <GameButton variant="ghost" size="small" to={statePath(simulationId, selectedState.id)}>Stranica države</GameButton> : null}
            <span className="dossier-count" role="status">{countLabel}</span>
          </div>
          <CityReturnProvider returnTo={pathname + search}>
            <SimulationCitiesTable
              simulationId={simulationId} cities={cities} rememberOrder
              emptyText={mineOnly ? 'Nijedan tvoj grad ne odgovara filterima.' : 'Nijedan grad ne odgovara pretrazi.'}
            />
          </CityReturnProvider>
        </GamePanel>
      )}
    </div>
  );
}

function SimulationCitiesPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('worldDirectories');
  return <WorldDirectoryScope desk={desk}><CitiesWorkspace key={simulationId} simulationId={simulationId} desk={desk} /></WorldDirectoryScope>;
}

export default SimulationCitiesPage;
