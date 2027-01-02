import { Link } from 'react-router-dom';
import { summarizeEngineerPlaces } from '../../utils/engineerPlaceUi';
import { describeProfessionPlaces } from '../../utils/jobOpeningsUi';
import JobOpeningRules from './JobOpeningRules';

// Desna ploča registra dok niko nije izabran (REQ-SW-1743): gdje su inženjeri, po struci i šta otvara posao.
function EngineersSidePanel({ simulationId, engineers, filters, onFilter }) {
  const { total, kinds, professions, free } = summarizeEngineerPlaces(engineers);
  const base = `/simulations/${simulationId}`;
  const toggle = (key, value) => onFilter(key, filters[key] === value ? '' : value);

  return (
    <div className="ks-engineers-side">
      <header className="ks-world-preview-head">
        <h2>Gdje su inženjeri</h2>
        <p>Posao i perkove biraju sami. Ti mijenjaš uslove: gdje ima mjesta i šta se školuje.</p>
      </header>
      <ul className="ks-engineers-side-kinds" aria-label="Po vrsti mjesta">
        {kinds.map((kind) => (
          <li key={kind.key}>
            <button type="button" aria-pressed={filters.kind === kind.key} onClick={() => toggle('kind', kind.key)}>
              <span>{kind.label}</span><strong>{kind.count}</strong>
            </button>
          </li>
        ))}
      </ul>
      <table className="ks-engineers-side-professions">
        <caption>Po struci (ukupno {total})</caption>
        <thead><tr><th>Struka</th><th>Svi</th><th>Bez posla</th><th>Punom snagom i u</th></tr></thead>
        <tbody>
          {professions.map((entry) => (
            <tr key={entry.key}>
              <th scope="row">
                <button type="button" aria-pressed={filters.profession === entry.key} onClick={() => toggle('profession', entry.key)}>
                  {entry.label}
                </button>
              </th>
              <td>{entry.total}</td>
              <td className={entry.free ? 'negative' : ''}>{entry.free}</td>
              <td className="ui-muted">{describeProfessionPlaces(entry.key)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section aria-label="Šta otvara posao">
        <h3>{free ? `Šta bi otvorilo posao (${free} bez posla)` : 'Šta otvara nova mjesta'}</h3>
        <JobOpeningRules links={{ factory: `${base}/cities?mine=1`, science: `${base}/cities?mine=1`, development: `${base}/development-companies` }} />
        <p className="ui-muted">Šta se školuje mijenja usmjerenje univerziteta: <Link to={`${base}/universities`}>Univerziteti</Link>.</p>
      </section>
    </div>
  );
}

export default EngineersSidePanel;
