import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileIcon, profileLabel } from '../../utils/educationUi';
import { UNIVERSITY_SORT_COLUMNS } from '../../utils/universityWorldFilters';

function SortHeader({ columnKey, activeSort, onSort, className }) {
  const isActive = columnKey === activeSort;
  return (
    <th className={className} aria-sort={isActive ? 'descending' : 'none'}>
      <button type="button" className={`table-sort-button ${isActive ? 'active' : ''}`} onClick={() => onSort(columnKey)}>
        {UNIVERSITY_SORT_COLUMNS[columnKey].label}{isActive ? ' ▾' : ''}
      </button>
    </th>
  );
}

// Tabela svih univerziteta sveta; ime vodi na karticu "Univerziteti" grada sa izabranim univerzitetom.
function UniversitiesWorldTable({ simulationId, universities, sort, onSort }) {
  const header = (key, className) => <SortHeader columnKey={key} activeSort={sort} onSort={onSort} className={className} />;
  return (
    <div className="selectable-table-wrap">
      <table className="selectable-table universities-world-table" aria-label="Univerziteti sveta">
        <thead>
          <tr>
            {header('name')}
            {header('city')}
            {header('state')}
            {header('level')}
            <th>Profil</th>
            {header('graduates')}
            {header('active', 'numeric')}
            {header('upkeep', 'numeric')}
          </tr>
        </thead>
        <tbody>
          {universities.map((university) => (
            <tr key={university.id} className={university.isClosed ? 'bad' : ''}>
              <td>
                <span className="asset-name-cell">
                  <span className={`status-dot ${university.isClosed ? 'bad' : 'good'}`} aria-label={university.isClosed ? 'Zatvoren' : 'Radi'} />
                  <Link to={`/simulations/${simulationId}/cities/${university.cityId}?tab=universities&university=${university.id}`}>
                    {university.name}
                  </Link>
                </span>
              </td>
              <td><Link to={`/simulations/${simulationId}/cities/${university.cityId}`}>{university.cityName}</Link></td>
              <td>
                <span className="asset-name-cell">
                  <span className="state-color-swatch" style={{ background: university.stateColor ?? 'var(--border)' }} aria-hidden="true" />
                  <Link to={`/simulations/${simulationId}/states/${university.stateId}`}>{university.stateName}</Link>
                </span>
              </td>
              <td>
                <span className="asset-level-cell">
                  <span>Nv. {university.level}{university.dropsNextTurn ? ' ↓' : ''}</span>
                  <span className="mini-track"><span style={{ width: `${Math.max(0, Math.min(100, university.progressPercent))}%` }} /></span>
                </span>
              </td>
              <td><span className={`university-card-profile skill-${university.profile}`}>{profileIcon(university.profile)} {profileLabel(university.profile)}</span></td>
              <td>{university.isClosed ? 'zatvoren (okupacija)' : describeGraduateRate(university.expectedGraduates)}</td>
              <td className="numeric">{university.activeGraduates}</td>
              <td className="numeric">{university.isClosed ? '-' : `−${formatEur(university.upkeep)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default UniversitiesWorldTable;
