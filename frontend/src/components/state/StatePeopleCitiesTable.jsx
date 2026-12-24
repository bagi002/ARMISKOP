import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { compareCities, resolveDeltaText, unemploymentTone } from '../../utils/peopleCitiesTable';
import { matchesSearch } from '../../utils/searchText';
import { createRowKeyHandler } from '../ui/DataTableRow';

// Redoslijed je isti kao redoslijed kolona u redovima tabele.
const SORT_OPTIONS = Object.freeze([
  { key: 'name', label: 'Grad', defaultDir: 'asc' },
  { key: 'population', label: 'Stanovnika', defaultDir: 'desc' },
  { key: 'unemployment', label: 'Nezaposlenost', defaultDir: 'desc' },
  { key: 'universities', label: 'Univ.', defaultDir: 'desc' }
]);

// Sortabilna tabela gradova po stanovništvu, nezaposlenosti i univerzitetima (REQ-SW-1333). Red bira grad klikom ili sa
// Enter, a radnja je u panelu izabranog grada (REQ-SW-1457); ime i dalje otvara grad.
function StatePeopleCitiesTable({
  simulationId, cities = [], cityHref, canOpenCity, returnTo, selectedCityId, onSelectCity
}) {
  const [sort, setSort] = useState({ key: 'unemployment', dir: 'desc' });
  const [query, setQuery] = useState('');
  const sorted = useMemo(
    () => cities.filter((city) => matchesSearch(query, city.name))
      .sort((left, right) => compareCities(left, right, sort.key, sort.dir) || (left.id - right.id)),
    [cities, query, sort]
  );

  if (!cities.length) return null;

  const toggleSort = (option) => {
    setSort((current) => (current.key === option.key
      ? { key: option.key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
      : { key: option.key, dir: option.defaultDir }));
  };

  return (
    <section className="ks-people-cities" aria-labelledby="ks-people-cities-heading">
      <div className="ks-people-subhead">
        <h4 id="ks-people-cities-heading">Gradovi države ({cities.length})</h4>
        <input type="search" value={query} placeholder="Pronađi grad" aria-label="Pronađi grad" onChange={(event) => setQuery(event.target.value)} />
        <span className="ks-people-hint">Sortirano po: {SORT_OPTIONS.find((item) => item.key === sort.key)?.label}</span>
      </div>
      <div className="ks-people-table-wrap">
        <table className="ks-people-table">
          <thead>
            <tr>
              {SORT_OPTIONS.map((option) => {
                const active = sort.key === option.key;
                const alignClass = option.key === 'name' ? '' : 'is-num';
                const order = option.key === 'name' ? 'grad' : option.key === 'population' ? 'population'
                  : option.key === 'universities' ? 'universities' : 'unemployment';
                return (
                  <th key={option.key} className={alignClass} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className={`ks-people-sort${active ? ' is-active' : ''}`} data-sort={order} onClick={() => toggleSort(option)}>
                      {option.label}{active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((city) => {
              const accessible = canOpenCity ? canOpenCity(city.stateId) : true;
              const isSelected = String(city.id) === String(selectedCityId);
              const choose = onSelectCity ? () => onSelectCity(String(city.id)) : undefined;
              const href = accessible && cityHref ? withReturnPath(cityHref(simulationId, city.id, city.stateId), returnTo) : '';
              const delta = resolveDeltaText(city.lastChange);
              const uniCount = Number(city.universityCount) || 0;
              const unemp = Number(city.unemploymentPercent) || 0;
              const tone = unemploymentTone(unemp);
              return (
                <tr key={city.id} aria-current={isSelected ? 'true' : undefined} className={choose ? 'is-selectable' : undefined}
                  tabIndex={choose ? 0 : undefined} onClick={choose} onKeyDown={choose ? createRowKeyHandler(city, choose) : undefined}>
                  <td>
                    <div className="ks-people-city-cell">
                      {href ? <Link className="ks-people-city-link" to={href}>{city.name}</Link> : <span>{city.name}</span>}
                      {city.isCapital ? <span className="ks-people-mini-badge">Glavni</span> : null}
                      {city.isOccupied ? <span className="ks-people-mini-badge is-bad">Okupiran</span> : null}
                    </div>
                  </td>
                  <td className="is-num">
                    <span>{formatPopulation(city.population)}</span>
                    {delta ? <small className={`ks-people-delta ${delta.tone}`}>{delta.text}</small> : null}
                  </td>
                  <td className="is-num">
                    <span className={`ks-people-unemp ${tone}`}>{formatPercent(unemp, 1)}</span>
                    <span className="ks-people-micro-bar" aria-hidden="true">
                      <i className={tone} style={{ width: `${Math.min(100, Math.max(0, unemp))}%` }} />
                    </span>
                  </td>
                  <td className="is-num">
                    {uniCount > 0 ? <span>{uniCount} <small>(niv. {city.universityLevelTotal ?? 0})</small></span> : <span className="ks-tone-quiet">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {sorted.length ? null : <p className="ks-tone-quiet">Nijedan grad ne odgovara pretrazi.</p>}
      </div>
    </section>
  );
}

export default StatePeopleCitiesTable;
