import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCityLink } from '../../context/ConfederationViewContext';
import { withParam } from '../../utils/engineerFilters';
import { CITY_FILTERS, CITY_SORTS, countCityFilters, filterStateCities, readCityDirectory } from '../../utils/stateCityDirectory';
import { EducationViewToggle } from '../education/EducationSkillChips';
import SimulationCitiesTable from '../SimulationCitiesTable';
import StateCityTile from './StateCityTile';

// Kartica "Gradovi": brzi filteri sa brojem, pretraga, sortiranje, kartice ili tabela; grad iz ?city= je istaknut (REQ-SW-259).
function StateCitiesDirectory({ simulationId, cities, showState }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const { canOpenCity } = useCityLink();
  const directory = readCityDirectory(searchParams);
  const highlightRef = useRef(null);
  const sectionRef = useRef(null);
  const counts = useMemo(() => countCityFilters(cities), [cities]);
  const rows = useMemo(() => filterStateCities(cities, { ...directory, query }), [cities, directory.filter, directory.sort, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const largestPopulation = Math.max(0, ...cities.map((city) => city.population));
  const setParam = (key, value) => setSearchParams((current) => withParam(current, key, value), { replace: true });

  useEffect(() => {
    const target = highlightRef.current ?? sectionRef.current?.querySelector('tr.highlighted');
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [directory.highlightId, directory.view]);

  if (cities.length === 0) {
    return (
      <section className="panel-card state-cities-directory">
        <p className="education-empty-note muted-text">{showState ? 'Clanice konfederacije jos nemaju gradove.' : 'Drzava nema gradove (nema teritoriju na mapi).'}</p>
      </section>
    );
  }

  return (
    <section ref={sectionRef} className="panel-card state-cities-directory">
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
        <input type="search" className="education-search" value={query} placeholder="Trazi grad" aria-label="Pretraga gradova"
          onChange={(event) => setQuery(event.target.value)} />
        <select value={directory.sort} aria-label="Sortiranje" onChange={(event) => setParam('sort', event.target.value === 'population' ? '' : event.target.value)}>
          {Object.entries(CITY_SORTS).map(([key, option]) => <option key={key} value={key}>Sortiraj: {option.label}</option>)}
        </select>
        <span className="education-count">{rows.length === cities.length ? cities.length : `${rows.length} / ${cities.length}`}</span>
        <EducationViewToggle view={directory.view} onChange={(view) => setParam('view', view === 'cards' ? 'cards' : '')} />
      </div>
      {rows.length === 0 ? <p className="education-empty-note muted-text">Nijedan grad ne odgovara filterima.</p> : null}
      {rows.length > 0 && directory.view === 'table' ? (
        <SimulationCitiesTable simulationId={simulationId} cities={rows} showState={showState} highlightId={directory.highlightId} />
      ) : null}
      {rows.length > 0 && directory.view === 'cards' ? (
        <div className="state-city-tiles">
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
              />
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

export default StateCitiesDirectory;
