import { useEffect, useMemo, useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationEconomy } from '../api/simulationEconomyApi';
import { CityReturnProvider } from '../context/ConfederationViewContext';
import { matchesDirectoryQuery } from '../utils/atlasDirectoryUi';
import { withParam } from '../utils/engineerFilters';
import { useMultiplayer } from '../context/MultiplayerContext';
import { EmptyState, ErrorState, LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../components/ui';
import SimulationCitiesTable from '../components/SimulationCitiesTable';
import { formatPercent, formatPopulation, statePath } from '../utils/cityEconomyUi';
import { matchesStateFilter, resolveStateFilterIds, stateFilterLabel } from '../utils/stateFilterUi';

function SimulationCitiesPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const { ownsCityState, usesSeats } = useMultiplayer();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const query = searchParams.get('q') ?? '';
  const stateFilter = searchParams.get('state') ?? '';
  const mineOnly = searchParams.get('mine') === '1';

  useEffect(() => {
    let isActive = true;
    fetchSimulationEconomy(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  const cities = useMemo(() => {
    const stateIds = resolveStateFilterIds(record?.states, stateFilter);
    return (record?.cities ?? []).filter((city) => (
      (!mineOnly || ownsCityState(city.stateId))
      && matchesStateFilter(stateIds, city.stateId)
      && matchesDirectoryQuery(query, city.name, city.stateName)
    ));
  }, [record, query, stateFilter, mineOnly, ownsCityState]);

  if (error) {
    return (
      <ErrorState title="Gradovi nisu dostupni" message={error}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Ucitavanje gradova..." />;
  }

  const selectedState = record.states.find((state) => String(state.id) === stateFilter);
  const totalForScope = mineOnly
    ? (record.cities ?? []).filter((city) => ownsCityState(city.stateId)).length
    : record.cities.length;
  const countLabel = cities.length === totalForScope ? `${cities.length} gradova` : `${cities.length} od ${totalForScope} gradova`;

  const setMineFilter = (onlyMine) => {
    const next = new URLSearchParams(searchParams);
    if (onlyMine) next.set('mine', '1');
    else next.delete('mine');
    setSearchParams(next, { replace: true });
  };

  // Gradovi (REQ-SW-587, REQ-SW-632): StatTile + DataTable; ?mine=1 = Moji gradovi.
  return (
    <div className="dossier-page" data-tour="page-cities">
      <SectionHeader
        eyebrow="Registar"
        title={mineOnly ? 'Moji gradovi' : 'Gradovi'}
        as="h1"
        description={mineOnly
          ? 'Gradovi tvojih drzava. Klik bira grad, drugi klik (ili Enter) otvara upravljanje.'
          : usesSeats
            ? 'Svi gradovi u partiji. Svoje otvaras; tudji su u listi za pregled.'
            : 'Klik bira grad, drugi klik (ili Enter) otvara upravljanje gradom; klik na drzavu otvara njenu stranicu.'}
        actions={usesSeats ? (
          <div className="armies-filter" role="group" aria-label="Filter gradova">
            <GameButton size="small" variant={mineOnly ? 'ghost' : 'secondary'} onClick={() => setMineFilter(false)}>Svi</GameButton>
            <GameButton size="small" variant={mineOnly ? 'secondary' : 'ghost'} onClick={() => setMineFilter(true)}>Moji</GameButton>
          </div>
        ) : null}
      />
      <div className="dossier-tiles">
        <StatTile label={mineOnly ? 'Moji gradovi' : 'Gradovi'} value={String(totalForScope)} />
        <StatTile label="Stanovnici" value={formatPopulation(record.world.population)} />
        <StatTile label="Nezaposlenost" value={formatPercent(record.world.unemploymentPercent)} />
      </div>
      {!record.simulation.hasMap ? (
        <EmptyState title="Partija jos nema mapu" message="Gradovi se postavljaju na mapu. Napravi mapu i gradovi ce se automatski generisati."
          action={<GameButton variant="primary" to={`/simulations/${simulationId}/map`}>Idi na mapu</GameButton>} />
      ) : (
        <GamePanel chamfered={false} className="dossier-table-panel">
          <div className="dossier-toolbar">
            <input type="search" className="dossier-search" value={query} onChange={(event) => setSearchParams((current) => withParam(current, 'q', event.target.value), { replace: true })}
              placeholder="Pretrazi po imenu grada ili drzave" aria-label="Pretraga gradova" />
            <select className="dossier-select" value={stateFilter} aria-label="Filter po drzavi"
              onChange={(event) => {
                const next = new URLSearchParams(searchParams);
                if (event.target.value) next.set('state', event.target.value);
                else next.delete('state');
                setSearchParams(next);
              }}>
              <option value="">Sve drzave</option>
              {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
            </select>
            {selectedState ? <GameButton variant="ghost" size="small" to={statePath(simulationId, selectedState.id)}>Stranica drzave</GameButton> : null}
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

export default SimulationCitiesPage;
