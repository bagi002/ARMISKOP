import { useLocation } from 'react-router-dom';
import { CityReturnProvider, useCityLink } from '../../context/ConfederationViewContext';
import { formatInfrastructure, formatPercent, formatPopulation, statePath } from '../../utils/cityEconomyUi';
import { withReturnPath } from '../../utils/cityReturnPath';
import { withParam } from '../../utils/educationDirectoryUi';
import { stateFilterLabel } from '../../utils/stateFilterUi';
import { selectedDirectoryEntry, worldDirectoryReturn } from '../../utils/worldDirectoryUi';
import { readDirectoryOrder } from '../../utils/atlasDirectoryUi';
import { CITY_TABLE_COLUMNS } from '../../utils/dossierUi';
import { sortRows } from '../../utils/uiKit';
import SimulationCitiesTable, { CITY_DEFAULT_ORDER } from '../SimulationCitiesTable';
import { EmptyState, GameButton, ScopeSwitch } from '../ui';
import { ResetWorldFilters, WorldDirectoryDesk, WorldDirectoryPreview } from './WorldDirectoryDesk';

function CityPreview({ city, simulationId, returnTo }) {
  const { canOpenCity, cityHref } = useCityLink();
  if (!city) return <WorldDirectoryPreview />;
  const canOpen = canOpenCity(city.stateId);
  const facts = [
    { label: 'Stanovnici', value: formatPopulation(city.population) },
    { label: 'Infrastruktura', value: formatInfrastructure(city.infrastructure) },
    { label: 'Nezaposlenost', value: formatPercent(city.unemploymentPercent) }
  ];
  return (
    <WorldDirectoryPreview title={city.name} subtitle={city.stateName}
      access={{ label: canOpen ? (city.isCapital ? 'Glavni grad' : 'Dosije dostupan') : 'Samo pregled', tone: canOpen ? 'green' : 'neutral' }}
      facts={facts}>
      <div className="ks-world-preview-actions">
        {canOpen ? <GameButton size="small" variant="primary" to={cityHref(simulationId, city.id, city.stateId)}>Otvori grad</GameButton> : null}
        {city.stateId ? <GameButton size="small" to={withReturnPath(statePath(simulationId, city.stateId), returnTo(city.id))}>Otvori državu</GameButton> : null}
      </div>
    </WorldDirectoryPreview>
  );
}

function WorldCitiesDesk({ simulationId, record, cities, params, setParams, usesSeats, mineOnly, setMineFilter, countLabel }) {
  const { pathname } = useLocation();
  const query = params.get('q') ?? '';
  const stateFilter = params.get('state') ?? '';
  const order = readDirectoryOrder(params, CITY_TABLE_COLUMNS, CITY_DEFAULT_ORDER);
  const selected = selectedDirectoryEntry(sortRows(cities, CITY_TABLE_COLUMNS, order), params.get('entry'));
  const update = (key, value) => setParams((current) => withParam(current, key, value), { replace: true });
  const clear = () => setParams((current) => withParam(withParam(current, 'q', ''), 'state', ''), { replace: true });
  const returnTo = (cityId) => worldDirectoryReturn(pathname, params, cityId);

  return (
    <CityReturnProvider returnTo={returnTo}>
      <WorldDirectoryDesk title={mineOnly ? 'Moji gradovi' : 'Gradovi'} scope={mineOnly ? 'Gradovi tvojih država' : 'Gradovi svih država'}
        actions={usesSeats ? <ScopeSwitch label="Opseg gradova" mineOnly={mineOnly} onChange={setMineFilter} /> : null}
        tour="page-cities" restoreKey={params.get('entry')} toolbar={(
          <div className="ks-world-directory-filters">
            <input type="search" aria-label="Pretraga gradova" placeholder="Grad ili država" value={query} onChange={(event) => update('q', event.target.value)} />
            <select value={stateFilter} aria-label="Filter po državi" onChange={(event) => update('state', event.target.value)}>
              <option value="">Sve države</option>
              {record.states.map((state) => <option key={state.id} value={state.id}>{stateFilterLabel(state)}</option>)}
            </select>
            <span role="status">{countLabel}</span>
          </div>
        )} list={record.simulation.hasMap ? (
          <SimulationCitiesTable simulationId={simulationId} cities={cities} rememberOrder stickyHeader
            selection={{ id: selected?.id, onChange: (id) => update('entry', id) }}
            emptyAction={query || stateFilter ? <ResetWorldFilters onClick={clear} /> : null}
            emptyText={mineOnly ? 'Nijedan tvoj grad ne odgovara filterima.' : 'Nijedan grad ne odgovara filterima.'} />
        ) : (
          <EmptyState title="Partija još nema mapu" message="Gradovi se generišu kada partija dobije mapu."
            action={<GameButton size="small" to={`/simulations/${simulationId}/map`}>Idi na mapu</GameButton>} />
        )} detail={<CityPreview city={selected} simulationId={simulationId} returnTo={returnTo} />} />
    </CityReturnProvider>
  );
}

export default WorldCitiesDesk;
