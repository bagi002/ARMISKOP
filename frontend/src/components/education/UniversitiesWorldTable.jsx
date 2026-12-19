import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatEur, statePath } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileIcon, profileLabel } from '../../utils/educationUi';
import { universityCityPath } from '../../utils/educationDirectoryUi';
import { withReturnPath } from '../../utils/cityReturnPath';
import { UNIVERSITY_TABLE_COLUMNS, resolveTableSort, sortKeyOfColumn } from '../../utils/educationTablesUi';
import { Chip, DataTable, FillBar } from '../ui';

// Univerziteti sveta kao DataTable (REQ-SW-589, REQ-SW-1072): redove sortira stranica iz ?sort=&dir=, a zaglavlje
// mijenja isti parametar. Ime vodi na karticu "Univerziteti" grada i nosi povratak na filtrirani imenik.
function UniversitiesWorldTable({ simulationId, universities, sort, direction, returnTo, onSortChange }) {
  const columns = useMemo(() => {
    const renderers = {
      name: (university) => (
        <span className="dossier-cell-name">
          <Link to={universityCityPath(simulationId, university, returnTo)}>{university.name}</Link>
          {university.isClosed ? <Chip tone="red">Zatvoren</Chip> : null}
        </span>
      ),
      cityName: (university) => (
        <Link to={withReturnPath(`/simulations/${simulationId}/cities/${university.cityId}`, returnTo)}>{university.cityName}</Link>
      ),
      stateName: (university) => (
        <span className="dossier-cell-name">
          <span className="map-legend-swatch" style={{ background: university.stateColor ?? 'var(--ui-dim)' }} aria-hidden="true" />
          <Link to={statePath(simulationId, university.stateId)}>{university.stateName}</Link>
        </span>
      ),
      level: (university) => (
        <span className="asset-level-cell">
          <span>Nv. {university.level}{university.dropsNextTurn ? ' · pada' : ''}</span>
          <FillBar
            ratio={Math.max(0, Math.min(1, university.progressPercent / 100))}
            label={university.dropsNextTurn ? 'Nivo pada sljedećeg poteza, napredak' : 'Napredak do sljedećeg nivoa'}
            tone={university.dropsNextTurn ? 'warn' : ''}
            className="mini-track"
          />
        </span>
      ),
      profile: (university) => <span className={`university-card-profile skill-${university.profile}`}><span aria-hidden="true">{profileIcon(university.profile)}</span> {profileLabel(university.profile)}</span>,
      expectedGraduates: (university) => (university.isClosed ? 'zatvoren (okupacija)' : describeGraduateRate(university.expectedGraduates)),
      activeGraduates: (university) => university.activeGraduates,
      upkeep: (university) => (university.isClosed ? '—' : `−${formatEur(university.upkeep)}`)
    };
    return UNIVERSITY_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] }));
  }, [simulationId, returnTo]);

  return (
    <DataTable columns={columns} rows={universities} sort={resolveTableSort(UNIVERSITY_TABLE_COLUMNS, sort, direction)}
      onSortChange={(columnKey) => onSortChange(sortKeyOfColumn(UNIVERSITY_TABLE_COLUMNS, columnKey))}
      label="Univerziteti svijeta" emptyTitle="Nema univerziteta" />
  );
}

export default UniversitiesWorldTable;
