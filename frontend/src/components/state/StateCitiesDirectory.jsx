import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { CityReturnProvider, useCityLink } from '../../context/ConfederationViewContext';
import { buildCitiesReturnPath } from '../../utils/cityReturnPath';
import { withParam } from '../../utils/engineerFilters';
import { scrollToElement } from '../../utils/scrollToElement';
import { CITY_FILTERS, CITY_SORTS, CITY_UNI_LEVEL_FILTERS, countCityFilters, filterStateCities, readCityDirectory } from '../../utils/stateCityDirectory';
import { EducationViewToggle } from '../education/EducationSkillChips';
import SimulationCitiesTable from '../SimulationCitiesTable';
import StateCityTile from './StateCityTile';
import { EmptyState, GamePanel } from '../ui';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { canChangeCityCapital } from '../../utils/stateSectionDetailsUi';

// Kartica "Gradovi": brzi filteri sa brojem, pretraga, sortiranje, kartice ili tabela; grad iz ?city= je istaknut (REQ-SW-259).
// Filteri i pretraga (?q=) su u URL-u, a otvoreni grad nosi povratnu adresu ove kartice (REQ-SW-511).
function StateCitiesDirectory({ simulationId, cities, showState, state, onChangeCapital, busyAction, desk = false }) {
  const { ownsState } = useMultiplayer();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const query = searchParams.get('q') ?? '';
  const { canOpenCity } = useCityLink();
  const returnTo = buildCitiesReturnPath(pathname, searchParams);
  const defaultView = desk ? 'table' : 'cards';
  const directory = readCityDirectory(searchParams, defaultView);
  const highlightRef = useRef(null);
  const sectionRef = useRef(null);
  const counts = useMemo(() => countCityFilters(cities), [cities]);
  const rows = useMemo(() => filterStateCities(cities, { ...directory, query }), [cities, directory.filter, directory.uniLevel, directory.sort, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const largestPopulation = Math.max(0, ...cities.map((city) => city.population));
  const setParam = (key, value) => setSearchParams((current) => withParam(current, key, value), { replace: true });

  useEffect(() => {
    const target = highlightRef.current ?? sectionRef.current?.querySelector('tr[aria-current]');
    if (desk) target?.querySelector('a')?.focus({ preventScroll: true });
    scrollToElement(target, { block: desk ? 'nearest' : 'center' });
  }, [directory.highlightId, directory.view, desk]);

  if (cities.length === 0) {
    return (
      <EmptyState title="Nema gradova" message={showState ? 'Članice konfederacije još nemaju gradove.' : 'Država nema gradove.'} />
    );
  }

  return (
    <CityReturnProvider returnTo={returnTo}>
    <div ref={sectionRef} className={desk ? "ks-territory-cities" : undefined}><GamePanel chamfered={false} className="state-cities-directory" eyebrow={desk ? undefined : "Izvještaj"} title={desk ? undefined : "Gradovi države"}>
      <div className="education-chips" role="group" aria-label="Brzi filteri gradova">
        {CITY_FILTERS.map((option) => (
          <button
            key={option.key || 'all'}
            type="button"
            className={`education-chip ${directory.filter === option.key ? 'active' : ''}`}
            aria-pressed={directory.filter === option.key}
            disabled={counts[option.key] === 0 && directory.filter !== option.key}
            onClick={() => setParam('filter', directory.filter === option.key ? '' : option.key)}
          >
            <span>{option.label}</span>
            <span className="education-chip-count">{counts[option.key]}</span>
          </button>
        ))}
      </div>
      <div className="education-toolbar">
        {desk ? <div className="ks-territory-filter">
          <select aria-label="Filter gradova" value={directory.filter} onChange={(event) => setParam('filter', event.target.value)}>
            {CITY_FILTERS.map((option) => <option key={option.key} value={option.key}>{option.label} ({counts[option.key]})</option>)}
          </select>
        </div> : null}
        <input type="search" className="education-search" value={query} placeholder="Traži grad" aria-label="Pretraga gradova"
          onChange={(event) => setParam('q', event.target.value)} />
        <select value={directory.uniLevel} aria-label="Minimalni nivo univerziteta" onChange={(event) => setParam('uniLevel', event.target.value)}>
          {CITY_UNI_LEVEL_FILTERS.map((option) => <option key={option.key || 'any'} value={option.key}>{option.label}</option>)}
        </select>
        <select value={directory.sort} aria-label="Sortiranje" onChange={(event) => {
          const sort = event.target.value;
          setSearchParams((current) => withParam(withParam(current, 'order', ''), 'sort', sort === 'population' ? '' : sort), { replace: true });
        }}>
          {Object.entries(CITY_SORTS).map(([key, option]) => <option key={key} value={key}>Sortiraj: {option.label}</option>)}
        </select>
        <span className="education-count">{rows.length === cities.length ? cities.length : `${rows.length} / ${cities.length}`}</span>
        <EducationViewToggle view={directory.view} onChange={(view) => setParam('view', view === defaultView ? '' : view)} />
      </div>
      {rows.length === 0 ? <EmptyState title="Nema rezultata" message="Nijedan grad ne odgovara filterima." /> : null}
      {rows.length > 0 && directory.view === 'table' ? (
        <SimulationCitiesTable simulationId={simulationId} cities={rows} showState={showState} showUniversities highlightId={directory.highlightId} rememberOrder defaultOrder={null} stickyHeader={desk} />
      ) : null}
      {rows.length > 0 && directory.view === 'cards' ? (
        <div className={`state-city-tiles${desk ? " ks-territory-city-cards" : ""}`}>
          {rows.map((city) => {
            const isHighlighted = String(city.id) === directory.highlightId;
            return (
              <StateCityTile
                key={city.id}
                ref={isHighlighted ? highlightRef : undefined}
                simulationId={simulationId}
                city={city}
                largestPopulation={largestPopulation}
                canOpen={canOpenCity(city.stateId)}
                isHighlighted={isHighlighted}
                showState={showState}
                onChangeCapital={canChangeCityCapital(state, city, ownsState) ? onChangeCapital : null}
                isBusy={Boolean(busyAction)}
              />
            );
          })}
        </div>
      ) : null}
    </GamePanel></div>
    </CityReturnProvider>
  );
}

export default StateCitiesDirectory;
