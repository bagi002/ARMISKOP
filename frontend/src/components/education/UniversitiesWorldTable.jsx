import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { formatEur, statePath } from '../../utils/cityEconomyUi';
import { describeCenter, describeGraduateRate, describeProfessionFocus, profileIcon, profileLabel } from '../../utils/educationUi';
import { UNIVERSITY_TABLE_COLUMNS, resolveTableSort, sortKeyOfColumn } from '../../utils/educationTablesUi';
import useUniversityLinks from '../../hooks/useUniversityLinks';
import OwnedLink from '../multiplayer/OwnedLink';
import { Chip, DataTable, FillBar } from '../ui';

const LOCKED_HINT = 'Grad druge države: samo pregled';

// Univerziteti sveta kao DataTable (REQ-SW-589, REQ-SW-1072): redove sortira stranica iz ?sort=&dir=, a zaglavlje
// mijenja isti parametar. Ime vodi na karticu "Univerziteti" grada i nosi povratak na filtrirani imenik;
// univerzitet čiji grad igrač ne smije otvoriti je red bez linka (REQ-SW-1194); pored imena nema oznake pristupa,
// pristup kaže panel detalja (REQ-SW-1315).
function UniversitiesWorldTable({ simulationId, universities, sort, direction, returnTo, onSortChange, selection }) {
  const { canOpen, cityHref, universityHref } = useUniversityLinks(simulationId, returnTo);
  const columns = useMemo(() => {
    const renderers = {
      name: (university) => (
        <span className="dossier-cell-name">
          <OwnedLink onClick={(event) => event.stopPropagation()} owned={canOpen(university)} to={universityHref(university)} title={canOpen(university) ? undefined : LOCKED_HINT}>{university.name}</OwnedLink>
          {university.isClosed ? <Chip tone="red">Zatvoren</Chip> : null}
        </span>
      ),
      cityName: (university) => (
        <OwnedLink onClick={(event) => event.stopPropagation()} owned={canOpen(university)} to={cityHref(university)} title={canOpen(university) ? undefined : LOCKED_HINT}>{university.cityName}</OwnedLink>
      ),
      stateName: (university) => (
        <span className="dossier-cell-name">
          <span className="map-legend-swatch" style={{ background: university.stateColor ?? 'var(--ui-dim)' }} aria-hidden="true" />
          <Link to={selection ? withReturnPath(statePath(simulationId, university.stateId), returnTo(university.id)) : statePath(simulationId, university.stateId)}
            onClick={(event) => event.stopPropagation()}>{university.stateName}</Link>
        </span>
      ),
      level: (university) => (
        <span className="asset-level-cell">
          <span className="asset-level-text">Nv. {university.level}{university.dropsNextTurn ? ' · pada' : ''}</span>
          <FillBar
            ratio={Math.max(0, Math.min(1, university.progressPercent / 100))}
            label={university.dropsNextTurn ? 'Nivo pada sljedećeg poteza, napredak' : 'Napredak do sljedećeg nivoa'}
            tone={university.dropsNextTurn ? 'warn' : ''}
            className="mini-track"
          />
        </span>
      ),
      profile: (university) => (
        <span className="engineer-profession-cell">
          <span className={`university-card-profile skill-${university.profile}`}><span aria-hidden="true">{profileIcon(university.profile)}</span> {profileLabel(university.profile)}</span>
          <small className="ui-muted">{describeProfessionFocus(university.professionShares)}</small>
        </span>
      ),
      center: (university) => (university.center ? (
        <span className="engineer-profession-cell">
          <span className="asset-level-text">{university.center.branchLabel} nv. {university.center.level}</span>
          <small className="ui-muted">istraživači {university.center.researchers} / {university.center.places}</small>
        </span>
      ) : describeCenter(null)),
      expectedGraduates: (university) => (university.isClosed ? 'zatvoren (okupacija)' : describeGraduateRate(university.expectedGraduates)),
      activeGraduates: (university) => university.activeGraduates,
      upkeep: (university) => (university.isClosed ? '—' : `−${formatEur(university.upkeep)}`)
    };
    return UNIVERSITY_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] }));
  }, [simulationId, canOpen, cityHref, universityHref, selection, returnTo]);

  return (
    <DataTable columns={columns} rows={universities} sort={resolveTableSort(UNIVERSITY_TABLE_COLUMNS, sort, direction)}
      onSortChange={(columnKey) => onSortChange(sortKeyOfColumn(UNIVERSITY_TABLE_COLUMNS, columnKey))}
      selectedKey={selection?.id} onSelect={selection ? (university) => selection.onChange(university.id) : undefined}
      rowProps={selection ? (university) => ({ 'data-world-entry': university.id }) : undefined} stickyHeader={Boolean(selection)}
      label="Univerziteti svijeta" emptyTitle="Nema univerziteta" />
  );
}

export default UniversitiesWorldTable;
