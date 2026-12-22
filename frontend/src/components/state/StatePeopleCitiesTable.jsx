import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { formatPercent, formatPopulation } from '../../utils/cityEconomyUi';

// Redoslijed je isti kao redoslijed kolona u redovima tabele.
const SORT_OPTIONS = Object.freeze([
  { key: 'name', label: 'Grad', defaultDir: 'asc' },
  { key: 'population', label: 'Stanovnika', defaultDir: 'desc' },
  { key: 'unemployment', label: 'Nezaposlenost', defaultDir: 'desc' },
  { key: 'universities', label: 'Univ.', defaultDir: 'desc' }
]);

function compareCities(left, right, key, dir) {
  const factor = dir === 'asc' ? 1 : -1;
  if (key === 'name') return String(left.name ?? '').localeCompare(String(right.name ?? ''), 'sr') * factor;
  if (key === 'population') return ((Number(left.population) || 0) - (Number(right.population) || 0)) * factor;
  if (key === 'universities') {
    const countDiff = (Number(left.universityCount) || 0) - (Number(right.universityCount) || 0);
    if (countDiff !== 0) return countDiff * factor;
    return ((Number(left.universityLevelTotal) || 0) - (Number(right.universityLevelTotal) || 0)) * factor;
  }
  return ((Number(left.unemploymentPercent) || 0) - (Number(right.unemploymentPercent) || 0)) * factor;
}

function resolveDeltaText(lastChange) {
  const value = Math.round(Number(lastChange) || 0);
  if (value === 0) return null;
  const sign = value > 0 ? '+' : '−';
  return { text: `${sign}${formatPopulation(Math.abs(value))}`, tone: value > 0 ? 'is-up' : 'is-down' };
}

function unemploymentTone(value) {
  const percent = Number(value) || 0;
  if (percent >= 30) return 'is-bad';
  if (percent >= 15) return 'is-warn';
  return 'is-good';
}

// Sortabilna tabela gradova po stanovništvu, nezaposlenosti i univerzitetima (REQ-SW-1333).
function StatePeopleCitiesTable({
  simulationId, cities = [], cityHref, canOpenCity, returnTo, selectedUniversityCityId, onSelectUniversityCity
}) {
  const [sort, setSort] = useState({ key: 'unemployment', dir: 'desc' });
  const sorted = useMemo(
    () => [...cities].sort((left, right) => compareCities(left, right, sort.key, sort.dir) || (left.id - right.id)),
    [cities, sort]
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
              <th className="is-action"><span className="visually-hidden">Izbor za univerzitet</span></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((city) => {
              const accessible = canOpenCity ? canOpenCity(city.stateId) : true;
              const eligibleForUni = !city.isOccupied && accessible;
              const isSelected = eligibleForUni && String(city.id) === String(selectedUniversityCityId);
              const href = accessible && cityHref ? withReturnPath(cityHref(simulationId, city.id, city.stateId), returnTo) : '';
              const delta = resolveDeltaText(city.lastChange);
              const uniCount = Number(city.universityCount) || 0;
              const unemp = Number(city.unemploymentPercent) || 0;
              const tone = unemploymentTone(unemp);
              return (
                <tr key={city.id} aria-current={isSelected ? 'true' : undefined}>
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
                  <td className="is-action">
                    {eligibleForUni && onSelectUniversityCity ? (
                      <button type="button" className={`ks-people-pick${isSelected ? ' is-selected' : ''}`}
                        onClick={() => onSelectUniversityCity(String(city.id))}
                        aria-pressed={isSelected}>
                        {isSelected ? 'Izabran' : 'Za univ.'}
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default StatePeopleCitiesTable;
