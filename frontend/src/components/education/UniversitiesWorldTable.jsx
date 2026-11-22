import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileIcon, profileLabel } from '../../utils/educationUi';
import { UNIVERSITY_TABLE_COLUMNS, resolveUniversityInitialSort } from '../../utils/educationTablesUi';
import { Chip, DataTable, FillBar } from '../ui';

// Univerziteti sveta kao DataTable (REQ-SW-589); ime vodi na karticu "Univerziteti" grada sa izabranim univerzitetom.
// Pocetno sortiranje dolazi iz URL-a (?sort=), isto kao za prikaz kartica.
function UniversitiesWorldTable({ simulationId, universities, sort }) {
  const columns = useMemo(() => {
    const renderers = {
      name: (university) => (
        <span className="dossier-cell-name">
          {university.isClosed ? <Chip tone="red">Zatvoren</Chip> : null}
          <Link to={`/simulations/${simulationId}/cities/${university.cityId}?tab=universities&university=${university.id}`}>{university.name}</Link>
        </span>
      ),
      cityName: (university) => <Link to={`/simulations/${simulationId}/cities/${university.cityId}`}>{university.cityName}</Link>,
      stateName: (university) => (
        <span className="dossier-cell-name">
          <span className="map-legend-swatch" style={{ background: university.stateColor ?? 'var(--ui-dim)' }} />
          <Link to={`/simulations/${simulationId}/states/${university.stateId}`}>{university.stateName}</Link>
        </span>
      ),
      level: (university) => (
        <span className="asset-level-cell">
          <span>Nv. {university.level}{university.dropsNextTurn ? ' ↓' : ''}</span>
          <FillBar
            ratio={Math.max(0, Math.min(1, university.progressPercent / 100))}
            label="Napredak nivoa"
            tone={university.dropsNextTurn ? 'warn' : ''}
            className="mini-track"
          />
        </span>
      ),
      profile: (university) => <span className={`university-card-profile skill-${university.profile}`}>{profileIcon(university.profile)} {profileLabel(university.profile)}</span>,
      expectedGraduates: (university) => (university.isClosed ? 'zatvoren (okupacija)' : describeGraduateRate(university.expectedGraduates)),
      activeGraduates: (university) => university.activeGraduates,
      upkeep: (university) => (university.isClosed ? '-' : `−${formatEur(university.upkeep)}`)
    };
    return UNIVERSITY_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] }));
  }, [simulationId]);

  return <DataTable key={sort} columns={columns} rows={universities} initialSort={resolveUniversityInitialSort(sort)} label="Univerziteti sveta" emptyTitle="Nema univerziteta" />;
}

export default UniversitiesWorldTable;
